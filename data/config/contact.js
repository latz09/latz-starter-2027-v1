// data/config/contact.js
// Single source of truth for the contact form: branding, feature flags,
// fields and all email copy. Field `name`s must match
// sanity/schemaTypes/contactForm.js (default set: name, email, phone, message).
// If a client's fields differ, edit that schema to match.

import { emailColors } from './theme';

export const contactConfig = {
	branding: {
		// Fallback only, like phone and email below: the live name, phone and
		// email come from Studio → SEO Settings.
		name: 'CLIENT_NAME',
		// Fallback only. The live logo comes from Studio → SEO Settings → Email
		// Logo (emailLogoUrl), so it's a stable Sanity CDN URL nobody hardcodes.
		logoUrl: '',
		// From the client's theme (`npm run theme` writes emailColors in
		// data/config/theme.js). Override one key here only if the email needs to
		// differ from the site, e.g. { ...emailColors, accent: '#123456' }.
		colors: emailColors,
		contactInfo: {
			phone: '', // Replace with client's actual phone
			email: process.env.CLIENT_EMAIL, // Or hardcode if needed
		},
	},

	email: {
		// The verified sending domain (mail.<client domain>). Leave it empty
		// during development: the form then sends from Resend's test sender,
		// notification only, and CLIENT_EMAIL = the Resend account's login email
		// during dev (the test sender only delivers there). Each client has its
		// own Resend account, signed up as the plus address
		// <you>+<slug>@latzwebdesign.com that new-client prints (decision 0027);
		// live forms always go to the client's inbox (CLIENT_EMAIL at launch). At final
		// review, `npm run email-domain` adds mail.<domain> to Resend and prints
		// the DNS records; `npm run email-domain -- --verify` writes the domain
		// here once Resend says it's verified. `npm run check -- --launch` blocks
		// until it is.
		fromDomain: '',
		// Time zone of the "submitted at" time in the notification email.
		timeZone: 'America/Chicago',
	},

	features: {
		// Auto-response to the person who filled out the form is a paid add-on.
		// Off by default — flip to true once the client's paid for it. Never
		// sent in test mode (empty email.fromDomain) or when the lead gave no email.
		autoResponseEmail: false,
	},

	formFields: [
		{
			name: 'name',
			label: 'Name',
			required: true,
			type: 'text',
			placeholder: 'Your name',
		},
		{
			name: 'email',
			label: 'Email',
			required: true,
			type: 'email',
			placeholder: 'you@example.com',
		},
		{
			name: 'phone',
			label: 'Phone Number',
			required: true,
			type: 'tel',
			placeholder: '(123) 456-7890',
		},
		{
			name: 'message',
			label: 'How can we help?',
			required: false,
			type: 'textarea',
			placeholder: 'Tell us about your project...',
		},
		// Add fields here as needed — supported types: text, email, tel, textarea, select, radio.
		// select/radio need an `options: [{ value, label }]` array, e.g.:
		// { name: 'projectType', label: 'Project Type', required: false, type: 'radio', options: [
		//   { value: 'new_site', label: 'New website' },
		//   { value: 'redesign', label: 'Redesign' },
		// ] },
	],

	// Spam guard (utils/spam/formGuard.js, decision 0017). If you rename the
	// name or message field above, rename it here too.
	// honeypotField: a random name per client (`f_` + 6 random characters),
	// written by new-client. Never a word browser autofill recognizes (company,
	// name, email, phone, address, website, url, org, fax, zip): Chrome once
	// filled `company_website` from a saved address and real leads were
	// silently dropped. It must not match a real field either. npm run check
	// flags the starter placeholder and blocks on either mistake.
	spam: {
		honeypotField: 'f_starter',
		nameField: 'name',
		messageField: 'message',
	},

	messaging: {
		clientEmailSubject: (name) => `New Website Inquiry from ${name}`,
		autoResponseSubject: (name) => `${name}, We Received Your Message`,

		clientNotificationEyebrow: 'New Website Inquiry',
		clientNotificationHeading: 'New lead from your website',
		clientNotificationIntro:
			"You have received a new message from your website's contact form.",

		autoResponseEyebrow: 'Message Received',
		autoResponseGreeting: (name) => `Thanks for reaching out, ${name}!`,
		autoResponseBody:
			"We've received your message and will be in touch within 1-2 business days.",
		autoResponseUrgentNote:
			'If you have any urgent questions, feel free to call us directly.',
		signoffLabel: 'Best regards,',
		autoResponseClosing: 'CLIENT_NAME', // The client's name, or a person and the name, e.g. 'Jeff<br/>Acme Cleaning Co'
	},
};
