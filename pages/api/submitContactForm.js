// pages/api/submitContactForm.js
// POST target for components/forms/SubmitContactForm.js.
// Runs the spam guard (decision 0017: honeypot, signed timer token, field
// cleaning, score), emails the client via Resend, and stores the submission
// as a `contactForm` document in Sanity, with where the lead came from and
// the pages they saw (Client Insights, decision 0018).
//
// Per-client config lives in data/config/contact.js, not here.
// Env: RESEND_API_KEY, CLIENT_EMAIL, SANITY_API_TOKEN (editor role),
// FORM_TOKEN_SECRET (without it the timer check is skipped), DATABASE_URL
// (journey store, optional).

import { Resend } from 'resend';
import { track } from '@vercel/analytics/server';
import { sanityClient } from '@/utils/cms/sanityConnection';
import { fetchSeoSettings } from '@/utils/cms/fetchSeoSettings';
import { contactConfig } from '@/data/config/contact';
import { hasTokenSecret, checkToken, cleanSubmission, scoreSubmission } from '@/utils/spam/formGuard';
import { cleanAttribution } from '@/utils/insights/cleanAttribution';
import { markConverted } from '@/utils/insights/db';
import ClientNotificationEmail from '@/emails/ClientNotificationEmail';
import AutoResponseEmail from '@/emails/AutoResponseEmail';

// Must match the `from` domain verified in Resend.
const FROM_DOMAIN = 'mail.latzwebdesign.com';

// A contact form never needs more; anything bigger is not a person.
export const config = { api: { bodyParser: { sizeLimit: '20kb' } } };

// One line per block, searchable in the Vercel logs as [form-guard].
const logBlock = (req, reason, extra = {}) =>
	console.warn(
		'[form-guard]',
		JSON.stringify({
			reason,
			ip: req.headers['x-forwarded-for'] || req.socket?.remoteAddress,
			ua: req.headers['user-agent'],
			...extra,
		}),
	);

export default async function handler(req, res) {
	if (req.method !== 'POST') {
		res.setHeader('Allow', ['POST']);
		res.status(405).end(`Method ${req.method} Not Allowed`);
		return;
	}

	const { formFields, messaging, features, spam } = contactConfig;
	const body = req.body && typeof req.body === 'object' ? req.body : {};

	// ── Spam guard ──────────────────────────────────────────────────────────
	// 1. Honeypot: hidden from people, filled by bots. Fake success, so the bot
	//    moves on; nothing is sent or stored. No `data._id`, so the browser
	//    records no lead event and the visit is never marked converted.
	if (body[spam.honeypotField]) {
		logBlock(req, 'honeypot');
		return res.status(200).json({ success: true, message: 'Form submitted successfully' });
	}

	// 2. Timer token: signed on page load, must be 2 s to 2 h old.
	if (hasTokenSecret()) {
		const token = checkToken(body.formToken);
		if (!token.ok) {
			logBlock(req, `token-${token.reason}`, token.age !== undefined ? { ageMs: token.age } : {});
			return res.status(400).json({ success: false, message: 'Please refresh the page and try again.' });
		}
	} else {
		console.warn('[form-guard] FORM_TOKEN_SECRET not set: timer check skipped.');
	}

	// 3. Clean and validate every configured field.
	const { values, errors } = cleanSubmission(body, formFields);
	if (errors.length > 0) {
		logBlock(req, 'invalid', { errors });
		return res.status(400).json({ success: false, message: errors.join('. ') });
	}

	// 4. Score. A real error, not fake success, so a false positive knows to call.
	const { score, reasons, blocked } = scoreSubmission(values, formFields, spam);
	if (blocked) {
		logBlock(req, 'score', { score, reasons });
		return res.status(400).json({
			success: false,
			message: "We couldn't send your message. Please contact us directly by phone or email.",
		});
	}
	if (score > 0) console.info('[form-guard]', JSON.stringify({ reason: 'score-passed', score, reasons }));

	const formData = {};
	formFields.forEach((field) => {
		formData[field.name] = values[field.name] || 'Not provided';
	});

	// Source and path, cleaned and capped. Missing or bad = {} (never blocks).
	const attribution = cleanAttribution(body.attribution);

	// Live name/phone/email/logo from seoSettings, so the client edits them in
	// the Studio. contactConfig.branding is only the fallback.
	const seo = await fetchSeoSettings();
	const branding = {
		...contactConfig.branding,
		name: seo?.siteName ?? contactConfig.branding.name,
		logoUrl: seo?.emailLogoUrl ?? contactConfig.branding.logoUrl,
		contactInfo: {
			...contactConfig.branding.contactInfo,
			phone: seo?.phone ?? contactConfig.branding.contactInfo.phone,
			email: seo?.email ?? contactConfig.branding.contactInfo.email,
		},
	};

	const timestamp = new Intl.DateTimeFormat('en-US', {
		timeZone: 'America/Chicago', // adjust per client if they're outside Central time
		year: 'numeric',
		month: 'long',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hour12: true,
	}).format(new Date());

	const emailProps = { branding, fields: formFields, formData, messaging, timestamp };

	// ── Email ───────────────────────────────────────────────────────────────
	let emailPromise = Promise.resolve();
	if (process.env.RESEND_API_KEY && process.env.CLIENT_EMAIL) {
		const resend = new Resend(process.env.RESEND_API_KEY);

		// Always notify the business owner. Reply-To is the lead's address, so
		// hitting Reply goes straight to the person who submitted.
		const emailsToSend = [
			resend.emails.send({
				from: `${branding.name} Website <forms@${FROM_DOMAIN}>`,
				to: process.env.CLIENT_EMAIL,
				replyTo: formData.email,
				subject: messaging.clientEmailSubject(formData.name),
				react: <ClientNotificationEmail {...emailProps} />,
			}),
		];

		// Auto-response to the lead is a paid add-on: only when the flag is on.
		if (features?.autoResponseEmail) {
			emailsToSend.push(
				resend.emails.send({
					from: `${branding.name} <forms@${FROM_DOMAIN}>`,
					to: formData.email,
					replyTo: branding.contactInfo.email,
					subject: messaging.autoResponseSubject(formData.name),
					react: <AutoResponseEmail {...emailProps} />,
				}),
			);
		}

		emailPromise = Promise.all(emailsToSend).catch((error) => {
			console.error('Error sending emails:', error);
		});
	} else {
		console.warn('Contact form: RESEND_API_KEY or CLIENT_EMAIL not set, no email sent.');
	}

	// ── Store in Sanity ─────────────────────────────────────────────────────
	let sanityResult = null;
	if (sanityClient && process.env.SANITY_API_TOKEN) {
		try {
			sanityResult = await sanityClient
				.withConfig({ token: process.env.SANITY_API_TOKEN })
				.create({
					_type: 'contactForm',
					...formData,
					...attribution,
					status: 'new', // API creates don't apply the schema's initialValue
					submittedAt: new Date().toISOString(),
				});
		} catch (sanityError) {
			console.error('Error storing data in Sanity:', sanityError);
		}
	} else {
		console.warn('Contact form: Sanity or SANITY_API_TOKEN not set, submission not stored.');
	}

	// ── Insights (decision 0018) ────────────────────────────────────────────
	// Only for a saved lead, and neither can fail the request. lead_submitted
	// sends 2 properties: the Vercel Pro limit.
	const insightsPromises = [];
	if (sanityResult) {
		const touch = attribution.lastTouch || attribution.firstTouch || {};
		insightsPromises.push(
			track(
				'lead_submitted',
				{ source: touch.source || 'direct', campaign: touch.campaign || null },
				{ headers: req.headers },
			).catch(() => {}),
			markConverted(attribution.sessionId),
		);
	}

	await Promise.all([emailPromise, ...insightsPromises]);

	return res.status(200).json({
		success: true,
		message: sanityResult
			? 'Form submitted successfully'
			: 'Form submitted successfully, but encountered an error storing data.',
		data: sanityResult ? { _id: sanityResult._id } : null,
	});
}
