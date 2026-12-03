// utils/insights/track.js
// One call sends a Vercel Web Analytics custom event AND records the same
// action in the journey buffer. Decision 0018.
//
// Vercel Pro allows 2 properties per custom event (8 with Web Analytics Plus),
// values up to 255 characters, no nested objects. Every event here sends 2 or
// fewer. Don't add a third without checking the client's plan.
//
//   cta_click     { label, location }   every ButtonLink and navbar link
//   phone_click   { location }          any tel: link (delegated listener)
//   email_click   { location }          any mailto: link (delegated listener)
//   form_start    { form, page }        first focus in a form, once per visit
//   not_found     { path, from }        the 404 page
//   lead_submitted { source, campaign } server-side, pages/api/submitContactForm.js
//
// A booking embed (Calendly etc.) can count a booking as a conversion with
//   trackInsight('booking', { location: 'calendly' }, { type: 'lead', label: 'booking' })
// from the embed's "booked" callback.

import { track } from '@vercel/analytics';
import { pushJourneyEvent } from './browserStore';

const MAX_VALUE = 255;

const cleanProps = (props) => {
	const out = {};
	Object.entries(props || {}).forEach(([key, value]) => {
		if (value === null || value === undefined) return;
		out[key] = typeof value === 'string' ? value.slice(0, MAX_VALUE) : value;
	});
	return out;
};

// journey: { type, label, path } for the journey buffer, or null to skip it.
export const trackInsight = (name, props, journey) => {
	try {
		track(name, cleanProps(props));
	} catch {
		// Analytics never breaks a click.
	}
	if (journey) pushJourneyEvent(journey.type, journey);
};

// Visible text of a link or button, for cta_click's label.
export const labelOf = (element, fallback = 'button') => {
	try {
		const text = (element?.innerText || element?.textContent || '').replace(/\s+/g, ' ').trim();
		return text ? text.replace(/\(opens in new tab\)$/, '').trim().slice(0, 100) : fallback;
	} catch {
		return fallback;
	}
};

export const trackCtaClick = (label, location) =>
	trackInsight('cta_click', { label, location }, { type: 'click', label: `cta: ${label} (${location})` });
