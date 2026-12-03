// STARTER TEMPLATE BUTTON

'use client';

import Link from 'next/link';
import clsx from 'clsx';
import { locationOf } from '@/utils/insights/browserStore';
import { labelOf, trackCtaClick } from '@/utils/insights/track';

const VARIANTS = {
	// PRIMARY
	'primary-on-light': 'bg-primary text-light hover:opacity-90',
	'primary-on-dark': 'bg-primary text-light hover:opacity-90',
	// SECONDARY
	'secondary-on-light': 'bg-secondary text-dark hover:opacity-90',
	'secondary-on-dark': 'bg-secondary text-light hover:opacity-90',
	// TERTIARY
	'tertiary-on-light': 'bg-dark text-light hover:opacity-90 border border-light',
	'tertiary-on-dark': 'bg-light text-dark hover:opacity-90 border',
};

/**
 * Reusable button link component.
 * @param {string} href - The destination link.
 * @param {string} variant - One of: 'primary-on-light', 'primary-on-dark', 'secondary-on-light', 'secondary-on-dark', 'tertiary-on-light', 'tertiary-on-dark'.
 * @param {boolean} external - Whether to use target="_blank".
 * @param {string} className - Additional classes.
 * @param {string} event - Optional location for the cta_click event (e.g. "hero"). Without it the
 *   location is found from the page: data-track-location, else the nearest <Section id>, else header/footer.
 * @param {ReactNode} children - The button label.
 *
 * Every click sends one `cta_click { label, location }` (Vercel + journey, decision 0018).
 */

export default function ButtonLink({
	href = '/',
	variant = 'primary-on-light',
	external = false,
	className = '',
	event,
	onClick,
	children,
	...props
}) {
	const baseStyles =
	'text-button inline-flex items-center justify-center rounded transition-all duration-300 px-1.25 py-0.75';

	const combined = clsx(baseStyles, VARIANTS[variant], className);

	const handleClick = (e) => {
		trackCtaClick(labelOf(e.currentTarget), event || locationOf(e.currentTarget));
		onClick?.(e);
	};

if (external) {
	return (
		<a
			href={href}
			className={combined}
			target='_blank'
			rel='noopener noreferrer'
			onClick={handleClick}
			{...props}
		>
			{children}
			<span className='sr-only'> (opens in new tab)</span>
		</a>
	);
}

	return (
		<Link href={href} onClick={handleClick} className={combined} {...props}>
			{' '}
			{/* Triggers analytics tracking on click */}
			{children}
		</Link>
	);
}
