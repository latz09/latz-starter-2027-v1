// utils/spam/formGuard.js
// Server-side spam guard for the contact form (decision 0017). No outside
// service: a signed timer token, strict field cleaning and a small score.
// Used by pages/api/formToken.js and pages/api/submitContactForm.js.
// Server only (node:crypto): never import it from a client component.
//
// Env: FORM_TOKEN_SECRET (any long random string, unique per client). Without
// it createToken() returns null and the API skips the timer check.

import { createHmac, timingSafeEqual } from 'node:crypto';

const MIN_AGE_MS = 2 * 1000; // a human can't fill the form in under 2 seconds
const MAX_AGE_MS = 2 * 60 * 60 * 1000; // the form refreshes its token hourly

const MAX_LENGTH = {
	text: 100,
	email: 254,
	tel: 30,
	select: 100,
	radio: 100,
	textarea: 2000,
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const BLOCK_SCORE = 3;

// ── Timer token ─────────────────────────────────────────────────────────────

const secret = () => process.env.FORM_TOKEN_SECRET || '';

export const hasTokenSecret = () => Boolean(secret());

const sign = (ts) => createHmac('sha256', secret()).update(ts).digest('hex');

// `${timestamp}.${hmac}`, or null when FORM_TOKEN_SECRET isn't set.
export function createToken() {
	if (!hasTokenSecret()) return null;
	const ts = String(Date.now());
	return `${ts}.${sign(ts)}`;
}

// Returns { ok, reason }: reason is 'format', 'signature', 'too-fast' or 'expired'.
export function checkToken(token) {
	if (typeof token !== 'string' || !/^\d{10,16}\.[0-9a-f]{64}$/.test(token)) {
		return { ok: false, reason: 'format' };
	}
	const [ts, sig] = token.split('.');
	const expected = Buffer.from(sign(ts), 'hex');
	const given = Buffer.from(sig, 'hex');
	if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
		return { ok: false, reason: 'signature' };
	}
	const age = Date.now() - Number(ts);
	if (age < MIN_AGE_MS) return { ok: false, reason: 'too-fast', age };
	if (age > MAX_AGE_MS) return { ok: false, reason: 'expired', age };
	return { ok: true, age };
}

// ── Cleaning ────────────────────────────────────────────────────────────────

// Options are { value, label } in the starter; plain strings work too.
const optionValues = (field) =>
	(field.options || []).map((o) => (typeof o === 'string' ? o : o?.value));

// Trims every configured field and validates it. Keys not in `fields` are
// ignored, so nothing unexpected reaches the email or Sanity.
export function cleanSubmission(body, fields) {
	const values = {};
	const errors = [];

	for (const field of fields) {
		const raw = body?.[field.name];
		if (raw !== undefined && raw !== null && typeof raw !== 'string') {
			errors.push(`${field.label} is invalid`);
			values[field.name] = '';
			continue;
		}
		const value = (raw || '').trim();
		values[field.name] = value;

		if (!value) {
			if (field.required) errors.push(`${field.label} is required`);
			continue;
		}

		const max = MAX_LENGTH[field.type] ?? MAX_LENGTH.text;
		if (value.length > max) {
			errors.push(`${field.label} is too long (max ${max} characters)`);
			continue;
		}

		if (field.type === 'select' || field.type === 'radio') {
			if (!optionValues(field).includes(value)) errors.push(`${field.label} is invalid`);
		} else if (field.type === 'email') {
			if (!EMAIL_RE.test(value)) errors.push(`${field.label} must be a valid email address`);
		} else if (field.type === 'tel') {
			const digits = value.replace(/\D/g, '').length;
			if (digits < 10 || digits > 15) errors.push(`${field.label} must be a valid phone number`);
		}
	}

	return { values, errors };
}

// ── Score ───────────────────────────────────────────────────────────────────

// Cleaned values in, { score, reasons, blocked } out. Blocked at BLOCK_SCORE.
//
// Strong signals (gibberish 3, links 2, dotted Gmail 2) add their points.
// Weak ones (blank message, one-word name, first select options) are common in
// real leads ("Sarah", no message, first option), so together they add at
// most 1: weak signals alone never block, they only tip a strong one over.
export function scoreSubmission(values, fields, { nameField, messageField } = {}) {
	let strong = 0;
	let weak = 0;
	const reasons = [];
	const add = (points, reason) => {
		strong += points;
		reasons.push(reason);
	};
	const addWeak = (reason) => {
		weak = 1;
		reasons.push(reason);
	};

	// Dotted Gmail: Gmail ignores dots, so bots vary them to look unique.
	for (const field of fields.filter((f) => f.type === 'email')) {
		const m = (values[field.name] || '').toLowerCase().match(/^([^@]+)@(gmail\.com|googlemail\.com)$/);
		if (m && (m[1].match(/\./g) || []).length >= 4) {
			add(2, 'dotted-gmail');
			break;
		}
	}

	const hasMessage = messageField && fields.some((f) => f.name === messageField);
	if (hasMessage) {
		const message = values[messageField] || '';
		if (!message) addWeak('blank-message');
		if (message.length >= 10 && !/\s/.test(message) && /[a-z]/.test(message) && /[A-Z]/.test(message)) {
			add(3, 'gibberish-message');
		}
		if ((message.match(/https?:\/\//gi) || []).length >= 2) add(2, 'links');
	}

	if (nameField && fields.some((f) => f.name === nameField)) {
		const name = values[nameField] || '';
		if (name && name.split(/\s+/).length === 1) addWeak('one-word-name');
	}

	const selects = fields.filter((f) => f.type === 'select' && optionValues(f).length >= 2);
	if (selects.length && selects.every((f) => values[f.name] === optionValues(f)[0])) {
		addWeak('first-options');
	}

	const score = strong + weak;
	return { score, reasons, blocked: score >= BLOCK_SCORE };
}
