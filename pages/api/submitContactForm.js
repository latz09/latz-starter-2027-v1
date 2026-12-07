// pages/api/submitContactForm.js
// POST target for components/forms/SubmitContactForm.js.
// Runs the spam guard (decision 0017: honeypot, signed timer token, field
// cleaning, score), emails the client via Resend, and stores the submission
// as a `contactForm` document in Sanity, with where the lead came from and
// the pages they saw (Client Insights, decision 0018).
//
// Leads are saved with a path ID (`leads.<uuid>`): in a public dataset a path
// document is readable only with a token, so leads never show up in the public
// API. Studio can't create or duplicate leads (sanity/leads.js) because it
// would give them a public root ID.
//
// Sender: contactConfig.email.fromDomain. Empty = test mode (development):
// Resend's shared test sender, which only delivers to the Resend account's own
// login email, so CLIENT_EMAIL = the Resend account's login email during dev
// (the test sender only delivers there). Notification only; the auto-response
// is skipped. `npm run email-domain -- --verify` sets fromDomain once the
// client's mail.<domain> is verified in Resend.
//
// Per-client config lives in data/config/contact.js, not here.
// Env: RESEND_API_KEY, CLIENT_EMAIL, SANITY_API_TOKEN (editor role),
// FORM_TOKEN_SECRET (without it the timer check is skipped), DATABASE_URL
// (journey store, optional).

import { randomUUID } from 'node:crypto';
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
import { clientNotificationText, autoResponseText } from '@/emails/plainText';

// Resend's shared test sender (test mode, when fromDomain is empty).
const TEST_SENDER = 'onboarding@resend.dev';

// A contact form never needs more; anything bigger is not a person.
export const config = { api: { bodyParser: { sizeLimit: '20kb' } } };

// What a visitor sees when nothing could be delivered or stored.
const CONTACT_DIRECTLY = "We couldn't send your message. Please contact us directly by phone or email.";

// One line per block, searchable in the Vercel logs as [form-guard]. No IP or
// user agent (decision 0018: nothing that identifies a visitor is kept).
// `blocked` says which way it went: true on a block, false on a scored pass.
const logBlock = (reason, extra = {}) => console.warn('[form-guard]', JSON.stringify({ blocked: true, reason, ...extra }));

// One line per failed email, searchable as [contact-email]. Error name and
// message only, with any email address in the message masked.
const logEmail = (which, error) =>
	console.error(
		'[contact-email]',
		JSON.stringify({
			which,
			name: error?.name || 'error',
			message: String(error?.message || error || '')
				.replace(/[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+/g, '<email>')
				.slice(0, 300),
		}),
	);

// Resend returns { data, error } and doesn't throw on an API error, so both
// are checked. Resolves true only when Resend accepted the email.
const sendEmail = async (resend, which, payload) => {
	try {
		const { error } = (await resend.emails.send(payload)) || {};
		if (error) {
			logEmail(which, error);
			return false;
		}
		return true;
	} catch (error) {
		logEmail(which, error);
		return false;
	}
};

export default async function handler(req, res) {
	if (req.method !== 'POST') {
		res.setHeader('Allow', ['POST']);
		res.status(405).end(`Method ${req.method} Not Allowed`);
		return;
	}

	const { formFields, messaging, features, spam, email: emailConfig = {} } = contactConfig;
	const body = req.body && typeof req.body === 'object' ? req.body : {};

	// ── Spam guard ──────────────────────────────────────────────────────────
	// 1. Honeypot: hidden from people, filled by bots. Fake success, so the bot
	//    moves on; nothing is sent or stored. No `data._id`, so the browser
	//    records no lead event and the visit is never marked converted.
	if (body[spam.honeypotField]) {
		logBlock('honeypot');
		return res.status(200).json({ success: true, message: 'Form submitted successfully' });
	}

	// 2. Timer token: signed on page load, must be 2 s to 2 h old. `retry`
	//    tells the form to fetch a fresh token and resend once; the reason
	//    stays in the log, never in the response (bots would learn from it).
	if (hasTokenSecret()) {
		const token = checkToken(body.formToken);
		if (!token.ok) {
			logBlock(`token-${token.reason}`, token.age !== undefined ? { ageMs: token.age } : {});
			return res.status(400).json({ success: false, retry: true, message: 'Please refresh the page and try again.' });
		}
	} else {
		console.warn('[form-guard] FORM_TOKEN_SECRET not set: timer check skipped.');
	}

	// 3. Clean and validate every configured field.
	const { values, errors } = cleanSubmission(body, formFields);
	if (errors.length > 0) {
		logBlock('invalid', { errors });
		return res.status(400).json({ success: false, message: errors.join('. ') });
	}

	// 4. Score. A real error, not fake success, so a false positive knows to call.
	const { score, reasons, blocked } = scoreSubmission(values, formFields, spam);
	if (blocked) {
		logBlock('score', { score, reasons });
		return res.status(400).json({ success: false, message: CONTACT_DIRECTLY });
	}
	// Scored but under the block line: sent and saved as normal, logged so a
	// near miss can be read later.
	if (score > 0) console.info('[form-guard]', JSON.stringify({ blocked: false, score, reasons }));

	const formData = {};
	formFields.forEach((field) => {
		formData[field.name] = values[field.name] || 'Not provided';
	});
	// The lead's real address: the first email-type field, whatever it's named.
	// '' when the form has no email field or it was left empty.
	const emailField = formFields.find((field) => field.type === 'email');
	const leadEmail = (emailField && values[emailField.name]) || '';

	// Source and path, cleaned and capped. Missing or bad = {} (never blocks).
	const attribution = cleanAttribution(body.attribution);

	// Live name/phone/email/logo from seoSettings, so the client edits them in
	// the Studio. contactConfig.branding is the fallback, also when Sanity is
	// unreachable: a lead is never lost to a settings read.
	let seo = null;
	try {
		seo = await fetchSeoSettings();
	} catch {
		console.warn('[contact] seoSettings unavailable, using contactConfig.branding');
	}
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
		timeZone: emailConfig.timeZone || 'America/Chicago',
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
	// Resolves to true when the notification to the client was accepted.
	let notificationPromise = Promise.resolve(false);
	let autoResponsePromise = Promise.resolve();
	if (process.env.RESEND_API_KEY && process.env.CLIENT_EMAIL) {
		const resend = new Resend(process.env.RESEND_API_KEY);
		const fromDomain = String(emailConfig.fromDomain || '').trim();
		const testMode = !fromDomain;
		const fromAddress = testMode ? TEST_SENDER : `forms@${fromDomain}`;

		// Always notify the business owner. Reply-To is the lead's address, so
		// hitting Reply goes straight to the person who submitted.
		notificationPromise = sendEmail(resend, 'notification', {
			from: `${branding.name} Website <${fromAddress}>`,
			to: process.env.CLIENT_EMAIL,
			...(leadEmail ? { replyTo: leadEmail } : {}),
			subject: messaging.clientEmailSubject(formData.name),
			react: <ClientNotificationEmail {...emailProps} />,
			// Our own plain text: Resend's, made from the HTML, runs words together.
			text: clientNotificationText(emailProps),
		});

		// Auto-response to the lead is a paid add-on: only when the flag is on,
		// the sender domain is verified (never from the test sender) and the
		// lead gave an address.
		if (features?.autoResponseEmail) {
			if (testMode) {
				console.info('[contact-email] test mode (no fromDomain): auto-response skipped');
			} else if (leadEmail) {
				autoResponsePromise = sendEmail(resend, 'auto-response', {
					from: `${branding.name} <${fromAddress}>`,
					to: leadEmail,
					replyTo: branding.contactInfo.email,
					subject: messaging.autoResponseSubject(formData.name),
					react: <AutoResponseEmail {...emailProps} />,
					text: autoResponseText(emailProps),
				});
			}
		}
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
					_id: `leads.${randomUUID()}`, // path ID: private in a public dataset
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

	const [notificationOk] = await Promise.all([notificationPromise, autoResponsePromise, ...insightsPromises]);

	// Neither emailed nor stored: the lead went nowhere, so say so.
	if (!notificationOk && !sanityResult) {
		console.error('[contact] lead not delivered: no email sent and nothing stored');
		return res.status(500).json({ success: false, message: CONTACT_DIRECTLY });
	}

	return res.status(200).json({
		success: true,
		message: sanityResult
			? 'Form submitted successfully'
			: 'Form submitted successfully, but encountered an error storing data.',
		data: sanityResult ? { _id: sanityResult._id } : null,
	});
}
