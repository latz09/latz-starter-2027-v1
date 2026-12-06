// STARTER TEMPLATE BUTTON

// components/ui/buttonStyles.js
// The button look, shared by ButtonLink (a client component) and PhoneButton
// (a server component). It lives in this plain module because a server
// component can't import values from a 'use client' file (decision 0026).
//
// This is the file /theme restyles from the client's style guide (Step 4).
// Keep the six VARIANTS keys and the exports; restyle the classes, BOX,
// BUTTON_BASE and the arrow. The first line marks the buttons as not styled
// yet: /theme deletes it, npm run check blocks while it's here.
//
// Starter defaults: primary and secondary are boxed; tertiary is a text link
// with an arrow (Arrow below). /theme restyles the tertiary look or, if the
// guide has no text-link button, maps it to the nearest boxed style and drops
// the arrow.

// The box primary and secondary share. Tertiary has none.
const BOX = 'rounded px-1.25 py-0.75';

export const BUTTON_BASE =
	'text-button inline-flex items-center justify-center transition-all duration-300';

export const VARIANTS = {
	// PRIMARY
	'primary-on-light': `${BOX} bg-primary text-light hover:opacity-90`,
	'primary-on-dark': `${BOX} bg-primary text-light hover:opacity-90`,
	// SECONDARY
	'secondary-on-light': `${BOX} bg-secondary text-dark hover:opacity-90`,
	'secondary-on-dark': `${BOX} bg-secondary text-light hover:opacity-90`,
	// TERTIARY (text link + arrow)
	'tertiary-on-light': 'gap-0.5 text-left text-dark hover:opacity-75',
	'tertiary-on-dark': 'gap-0.5 text-left text-light hover:opacity-75',
};

// Variants that get the arrow after the label. /theme changes this test if
// the guide puts an arrow on other variants (or none).
export const hasArrow = (variant = '') => variant.startsWith('tertiary');

// The arrow file is drawn as a CSS mask so it takes the link's current text
// color in every state (hover included). Starter default:
// public/images/icons/arrow-right.svg; /theme replaces the file with the
// guide's arrow (single colour, any fill) and keeps the path.
const ARROW_MASK = 'url(/images/icons/arrow-right.svg) center / contain no-repeat';

export function Arrow() {
	return (
		<span
			aria-hidden='true'
			className='inline-block shrink-0 w-1 h-1 bg-current'
			style={{ mask: ARROW_MASK, WebkitMask: ARROW_MASK }}
		/>
	);
}
