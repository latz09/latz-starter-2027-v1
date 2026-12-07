// components/ui/PhoneButton.js
// Starter shared component: a "Call <number>" button for any section.

import clsx from 'clsx';
import { fetchSeoSettings } from '@/utils/cms/fetchSeoSettings';
import { Arrow, BUTTON_BASE, VARIANTS, hasArrow } from './buttonStyles';

// tel: needs digits (and a leading +) only.
const telHref = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/**
 * Call button. The number always comes from Studio → SEO Settings
 * (fetchSeoSettings: published, stega off, so the tel: link stays clean);
 * only the words before it come from the caller (a section's label field).
 * Renders nothing until SEO Settings has a phone.
 *
 * An async server component and a plain <a href="tel:">, not ButtonLink: the
 * one delegated listener in InsightsCapture sends `phone_click { location }`,
 * and a ButtonLink would add a cta_click on top. `location` is written as
 * data-track-location (else the nearest <Section id> is used).
 *
 * @param {string} prefix - Words before the number ("Call", "Call or text:").
 * @param {string} variant - A VARIANTS key from ./buttonStyles.js.
 * @param {string} location - phone_click location, e.g. "hero".
 * @param {boolean} unstyled - Drop the button styles; className alone styles
 *   the link (a number shown as plain text or a heading).
 * @param {string} className - Extra classes.
 */
const PhoneButton = async ({
	prefix,
	variant = 'primary-on-light',
	location,
	unstyled = false,
	className = '',
}) => {
	const seo = await fetchSeoSettings();
	const phone = seo?.phone?.trim();
	if (!phone) return null;

	return (
		<a
			href={telHref(phone)}
			data-track-location={location || undefined}
			className={unstyled ? className : clsx(BUTTON_BASE, VARIANTS[variant], className)}
		>
			{prefix ? `${prefix} ${phone}` : phone}
			{!unstyled && hasArrow(variant) && <Arrow />}
		</a>
	);
};

export default PhoneButton;
