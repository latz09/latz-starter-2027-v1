'use client';

// components/forms/SubmitContactForm.js
// Client component that owns all form state. Drop it anywhere: <SubmitContactForm />

import { useEffect, useRef, useState } from 'react';
import ContactForm from './ContactForm';
import { contactConfig } from '@/data/config/contact';
import { flushJourney, getAttributionPayload, pushJourneyEvent } from '@/utils/insights/browserStore';

const { honeypotField } = contactConfig.spam;

// Spam guard timing (decision 0017). The API rejects a token under 2 seconds
// old and over 2 hours old, so: wait 2 s after a token fetched at submit time,
// and refresh it in the background every hour while the form is open.
const MIN_TOKEN_AGE_MS = 2000;
const TOKEN_REFRESH_MS = 60 * 60 * 1000;

// Derives initial (and reset) state straight from the field config, so a
// field rename in contact.js can never leave a stale key behind here —
// the class of bug that bit the message/description rename on Classic Log Homes.
// The honeypot key is included so it's sent (empty) like any other field.
const buildInitialFormData = () => {
	const initial = {};
	contactConfig.formFields.forEach((field) => {
		initial[field.name] = '';
	});
	initial[honeypotField] = '';
	return initial;
};

// { ok: true, token } on success. `token` is null when the site has no
// FORM_TOKEN_SECRET (the API then skips the timer check). { ok: false } when
// the request failed.
const fetchFormToken = async () => {
	try {
		const res = await fetch('/api/formToken', { cache: 'no-store' });
		if (!res.ok) return { ok: false, token: null };
		const { token } = await res.json();
		return { ok: true, token: token ?? null };
	} catch {
		return { ok: false, token: null };
	}
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const SubmitContactForm = () => {
	const [formData, setFormData] = useState(buildInitialFormData);
	// A ref, not state: the token never affects what renders.
	const tokenRef = useRef({ ok: false, token: null });

	// Token on mount, then refreshed hourly so an open tab never holds one
	// older than about an hour. `active` stops a late response from landing
	// after unmount.
	useEffect(() => {
		let active = true;
		const refresh = async () => {
			const result = await fetchFormToken();
			if (active) tokenRef.current = result;
		};
		refresh();
		const interval = setInterval(refresh, TOKEN_REFRESH_MS);
		return () => {
			active = false;
			clearInterval(interval);
		};
	}, []);

	const [isLoading, setIsLoading] = useState(false);
	const [error, setError] = useState('');
	const [success, setSuccess] = useState('');

	const handleInputChange = (e) => {
		const { name, value } = e.target;
		setFormData((prev) => ({
			...prev,
			[name]: value,
		}));
	};

	// Used only in the success state, by the "Send another message?" button.
	const handleReset = () => {
		setFormData(buildInitialFormData());
		setSuccess('');
		setError('');
	};

	const handleSubmit = async (e) => {
		e.preventDefault();
		setIsLoading(true);
		setError('');
		setSuccess('');

		// The mount fetch failed: retry once. A fresh token is too young for the
		// API, so wait out the 2 seconds (the button stays on "Sending...").
		if (!tokenRef.current.ok) {
			const retry = await fetchFormToken();
			if (!retry.ok) {
				setError('Please wait a moment and try again.');
				setIsLoading(false);
				return;
			}
			tokenRef.current = retry;
			await wait(MIN_TOKEN_AGE_MS);
		}

		try {
			// Where the lead came from and the pages they saw (decision 0018).
			// Empty when storage is blocked; the submission never depends on it.
			const attribution = getAttributionPayload();

			const post = async () => {
				const response = await fetch('/api/submitContactForm', {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({ ...formData, formToken: tokenRef.current.token, attribution }),
				});
				return response.json();
			};

			let result = await post();

			// The token was too old (a laptop slept with the form open) or too new
			// (a quick resend after an error): get a fresh one, let it age the
			// 2 seconds the API needs, and send once more before showing an error.
			if (!result.success && result.retry) {
				const fresh = await fetchFormToken();
				if (fresh.ok) {
					tokenRef.current = fresh;
					await wait(MIN_TOKEN_AGE_MS);
					result = await post();
				}
			}

			if (result.success) {
				// A lead event only for a lead that was actually saved. The honeypot's
				// fake success has no _id, so a blocked submit never marks the visit
				// converted (and looks the same to a bot).
				if (result.data?._id) {
					pushJourneyEvent('lead', { label: 'contact' });
					flushJourney();
				}
				setFormData(buildInitialFormData());
				setSuccess('Message sent successfully!');
			} else {
				setError(result.message || 'Something went wrong. Try again.');
			}
		} catch (err) {
			setError('Failed to send message. Please try again.');
		} finally {
			setIsLoading(false);
			// Never reuse a token: fetch a fresh one for the next submit. It is at
			// least 2 seconds old by the time anyone can fill the form again.
			fetchFormToken().then((result) => {
				tokenRef.current = result;
			});
		}
	};

	return (
		<ContactForm
			fields={contactConfig.formFields}
			honeypotField={honeypotField}
			formData={formData}
			handleInputChange={handleInputChange}
			handleSubmit={handleSubmit}
			handleReset={handleReset}
			isLoading={isLoading}
			error={error}
			success={success}
		/>
	);
};

export default SubmitContactForm;