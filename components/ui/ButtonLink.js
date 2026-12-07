'use client';

import Link from 'next/link';
import clsx from 'clsx';
import { locationOf } from '@/utils/insights/browserStore';
import { labelOf, trackCtaClick } from '@/utils/insights/track';
import { Arrow, BUTTON_BASE, VARIANTS, hasArrow } from './buttonStyles';

// Starter code (decision 0026): the look lives in ./buttonStyles.js, which
// /theme restyles per client. Don't style buttons here.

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
 * Every click sends one `cta_click { label, location }` (Vercel + journey, decision 0025).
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
	const combined = clsx(BUTTON_BASE, VARIANTS[variant], className);
	const arrow = hasArrow(variant) && <Arrow />;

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
				{arrow}
				<span className='sr-only'> (opens in new tab)</span>
			</a>
		);
	}

	return (
		<Link href={href} onClick={handleClick} className={combined} {...props}>
			{children}
			{arrow}
		</Link>
	);
}
