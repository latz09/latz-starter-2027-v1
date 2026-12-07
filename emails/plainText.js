// /emails/plainText.js
// The plain-text part of each email, sent next to the HTML as Resend's `text`.
// Without it Resend derives the text from the HTML and runs words together
// ("...comCall Sarah"), so every line break here is written out. Takes the same
// props as the React emails (emailProps in pages/api/submitContactForm.js).

const NOT_PROVIDED = 'Not provided';
const has = (v) => Boolean(v) && v !== NOT_PROVIDED;

// A radio/select value shows its label, like FieldRow does.
function display(field, value) {
	if (!has(value)) return NOT_PROVIDED;
	const match = field.options?.find((opt) => opt.value === value);
	return String(match ? match.label : value).trim();
}

// Short fields on one line; a textarea gets its label on its own line, then
// the message with its own line breaks.
function detailLines(fields, formData, timestamp) {
	const lines = [];
	for (const field of fields) {
		const value = display(field, formData[field.name]);
		if (field.type === 'textarea' && has(formData[field.name])) {
			lines.push('', `${field.label}`, value, '');
		} else {
			lines.push(`${field.label}: ${value}`);
		}
	}
	lines.push(`Sent: ${timestamp}`);
	return lines;
}

const POWERED_BY = 'Powered by Latz Web Design: https://www.latzwebdesign.com';

// Collapse 3+ newlines left by optional blocks, trim the ends.
const finish = (lines) => `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;

export function clientNotificationText({ fields, formData, messaging, timestamp }) {
	const { name, email, phone } = formData;
	return finish([
		messaging.clientNotificationEyebrow.toUpperCase(),
		messaging.clientNotificationHeading,
		'',
		messaging.clientNotificationIntro,
		'',
		has(email) ? `Reply to ${name}: ${email}` : '',
		has(phone) ? `Call ${name}: ${phone}` : '',
		'',
		'SUBMISSION DETAILS',
		...detailLines(fields, formData, timestamp),
		'',
		'--',
		has(email) ? `Need to reply? Email ${name} directly at ${email}, or just hit Reply.` : '',
		POWERED_BY,
	]);
}

export function autoResponseText({ branding, fields, formData, messaging, timestamp }) {
	const { phone } = branding.contactInfo || {};
	// The closing may hold <br/> for a second line (contact.js).
	const closing = String(messaging.autoResponseClosing || '')
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(/<[^>]+>/g, '')
		.trim();
	return finish([
		messaging.autoResponseGreeting(formData.name),
		'',
		messaging.autoResponseBody,
		'',
		'YOUR SUBMISSION',
		...detailLines(fields, formData, timestamp),
		'',
		messaging.autoResponseUrgentNote,
		'',
		messaging.signoffLabel,
		closing,
		'',
		'--',
		phone ? `Need immediate help? Call us at ${phone}` : '',
		POWERED_BY,
	]);
}
