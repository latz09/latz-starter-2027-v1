const { fontFamily } = require('tailwindcss/defaultTheme');

/** @type {import('tailwindcss').Config} */
module.exports = {
	content: [
		'./pages/**/*.{js,ts,jsx,tsx,mdx}',
		'./components/**/*.{js,ts,jsx,tsx,mdx}',
		'./app/**/*.{js,ts,jsx,tsx,mdx}',
		// The /design preview names every guide style here (themePreview). Without
		// it, a .text-* class no component uses yet (text-paragraph-lg) is dropped
		// from the CSS and renders at the inherited size.
		'./data/config/theme.js',
	],
	theme: {
		// `npm run theme` regenerates this block from docs/style-guide/tokens.json.
		// Keep the markers. Six brand slots + the four constants; no gray-500 etc.
		colors: {
			/* @gen:colors start */
			primary: '#025088',
			secondary: '#35B3E4',
			accent: '#DAEAEF',
			tertiary: '#D42AEF',
			dark: '#001A2C',
			light: '#F1F1F1',
			transparent: 'transparent',
			current: 'currentColor',
			white: '#ffffff',
			black: '#000000',
			/* @gen:colors end */
		},

		// Single-font by default: one face, loaded in app/layout.js as
		// --font-heading, which every h1-h6 and .text-* rule in globals.css
		// uses. A split-font style guide adds --font-body (see /theme).
		// `npm run theme` regenerates the keys between the markers.
		fontFamily: {
			/* @gen:fontFamily start */
			default: ['var(--font-heading)', ...fontFamily.sans],
			/* @gen:fontFamily end */
		},

		// Emptied out — this project's type sizes come from the clamp()-based
		// h1-h6 tags and .text-* classes in globals.css, not Tailwind's
		// default scale. Without this, text-lg/text-2xl/etc. would still be
		// usable and show up in autocomplete alongside the real classes.
		fontSize: {},

		spacing: {
			0: '0',
			0.25: '0.25rem',
			0.5: '0.5rem',
			0.75: '0.75rem',
			1: '1rem',
			1.25: '1.25rem',
			1.5: '1.5rem',
			1.75: '1.75rem',
			2: '2rem',
			2.25: '2.25rem',
			2.5: '2.5rem',
			2.75: '2.75rem',
			3: '3rem',
			3.25: '3.25rem',
			3.5: '3.5rem',
			3.75: '3.75rem',
			4: '4rem',
			4.25: '4.25rem',
			4.5: '4.5rem',
			4.75: '4.75rem',
			5: '5rem',
			5.25: '5.25rem',
			5.5: '5.5rem',
			5.75: '5.75rem',
			6: '6rem',
			6.25: '6.25rem',
			6.5: '6.5rem',
			6.75: '6.75rem',
			7: '7rem',
			7.25: '7.25rem',
			7.5: '7.5rem',
			7.75: '7.75rem',
			8: '8rem',
			8.25: '8.25rem',
			8.5: '8.5rem',
			8.75: '8.75rem',
			9: '9rem',
			9.25: '9.25rem',
			9.5: '9.5rem',
			9.75: '9.75rem',
			10: '10rem',
			10.25: '10.25rem',
			10.5: '10.5rem',
			10.75: '10.75rem',
			11: '11rem',
			11.25: '11.25rem',
			11.5: '11.5rem',
			11.75: '11.75rem',
			12: '12rem',
		},

		zIndex: {
			0: '0',
			10: '10',
			20: '20',
			30: '30',
			40: '40',
			50: '50',
			overlay: '9998',
			modal: '9999',
			menu: '99999', // the mobile menu icon, above the open panel (z-modal)
			auto: 'auto',
		},

		// `npm run theme` regenerates this from the guide's standard roundness:
		// none / DEFAULT / full only. sm, lg, 2xl are dropped on purpose, so
		// don't reach for them in client code.
		borderRadius: {
			/* @gen:borderRadius start */
			none: '0',
			DEFAULT: '0.35rem',
			sm: '0.35rem',
			lg: '1rem',
			'2xl': '1rem',
			full: '9999px',
			/* @gen:borderRadius end */
		},

		boxShadow: {
			none: 'none',
			soft: '0 1px 8px rgba(0, 0, 0, 0.08)',
			card: '0 4px 16px rgba(0, 0, 0, 0.1)',
			lifted: '0 8px 24px rgba(0, 0, 0, 0.12)',
		},

		extend: {
			screens: {
				'3xl': '1920px',
			},
			// ── Content width caps ──────────────────────────────────────────────
			// Consumed by .section-x-padding in globals.css, not used directly as
			// a class elsewhere. These are project-specific numbers pulled straight
			// from the designer's mockups — not Tailwind defaults, not values to
			// round or reuse from another client's config.
			maxWidth: {
				'8xl': '1920px', // confirm still in use before touching — unrelated to the two below
				container: '1440px', // designer's standard/base mockup width — the default content cap
				wide: '1728px', // designer's confirmed "larger screens" mockup width — cap from 1920px (3xl) up
				panel: '500px', // the mobile menu panel's cap
			},
			// ── Starter one-offs (spec 16 B12) ─────────────────────────────────
			// Named keys instead of arbitrary values, so npm run check lists none.
			// Hand-written: npm run theme never rewrites these.
			height: {
				nav: 'var(--nav-h)', // the nav bar; --nav-h itself lives in globals.css
				'screen-80': '80vh', // new-page's placeholder page
			},
			minHeight: {
				'screen-70': '70svh', // the 404 page
			},
			width: {
				panel: '85%', // the mobile menu panel
			},
			opacity: {
				44: '0.44', // the frosted nav bar (bg-light/44)
			},
			transitionDuration: {
				DEFAULT: '300ms',
			},
			// `npm run theme` writes this client's added spacing keys here: sizes
			// that repeat in the design and are not a quarter-rem step above. A
			// numeric key always means that many rem (14 = 14rem); anything else
			// gets a name (section, gutter). Never a numeric key with another value.
			spacing: {
				/* @gen:spacingExtra start */
				/* @gen:spacingExtra end */
			},
			// Named aspect ratios for image shapes that repeat in the design
			// (aspect-card). aspect-auto / -square / -video stay. Written by `npm run theme`.
			aspectRatio: {
				/* @gen:aspectRatio start */
				/* @gen:aspectRatio end */
			},
		},
	},
	plugins: [],
};
