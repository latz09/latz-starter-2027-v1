// data/config/theme.js
// Drives the /design preview (Colors + Typography tabs) so what you see there
// matches THIS client's real design system. `npm run theme` regenerates the
// block between the markers from docs/style-guide/tokens.json: the color slots
// keep the guide's names, and `typography` lists exactly the guide's styles in
// order (so a client with Paragraph Large + Small, or no Overline, shows just
// what it actually has). Hexes are read live from tailwind.config.js, not here.
//
// `tag` is the element rendered in the preview; `className` is the style applied
// to it (null for h1-h6, whose base rule already styles the tag). Edit by hand
// if you theme without /theme, or just re-run `npm run theme`.

export const themePreview = {
	/* @gen:themePreview start */
	colors: [
		{ name: 'Primary', slot: 'primary' },
		{ name: 'Secondary', slot: 'secondary' },
		{ name: 'Tertiary', slot: 'tertiary' },
		{ name: 'Accent', slot: 'accent' },
		{ name: 'Dark', slot: 'dark' },
		{ name: 'Light', slot: 'light' },
	],
	typography: [
		{ label: 'Hero Title', tag: 'h1', className: 'hero-title', sample: 'Hero Title' },
		{ label: 'H1', tag: 'h1', className: null, sample: 'Heading 1' },
		{ label: 'H2', tag: 'h2', className: null, sample: 'Heading 2' },
		{ label: 'H3', tag: 'h3', className: null, sample: 'Heading 3' },
		{ label: 'H4', tag: 'h4', className: null, sample: 'Heading 4' },
		{ label: 'H5', tag: 'h5', className: null, sample: 'Heading 5' },
		{ label: 'H6', tag: 'h6', className: null, sample: 'Heading 6' },
		{ label: 'Overline', tag: 'p', className: 'text-overline', sample: 'OVERLINE TEXT' },
		{
			label: 'Subheading',
			tag: 'p',
			className: 'text-subheading',
			sample: 'This is a subheading for additional context',
		},
		{
			label: 'Paragraph',
			tag: 'p',
			className: 'text-paragraph',
			sample:
				'This is body text for longer paragraphs and general content. It is designed for readability and comfortable reading at various screen sizes.',
		},
		{
			label: 'Caption',
			tag: 'p',
			className: 'text-caption',
			sample: 'This is caption text for small details',
		},
		{ label: 'Button Text', tag: 'p', className: 'text-button', sample: 'BUTTON TEXT' },
	],
	/* @gen:themePreview end */
};

// Light or dark site (spec 16 B5). `npm run theme` writes `mode` from
// tokens.json `siteTheme` (and --site-bg in app/globals.css, the body
// background). A dark site gets the dark nav on every page (DARK_NAV_EVERYWHERE
// in data/config/navigation.js), the dark mobile panel, and dark surfaces in
// the contact form, modals and /design previews. Theming by hand: set `mode`
// here AND --site-bg in globals.css.
export const siteTheme = {
	/* @gen:siteTheme start */
	mode: 'light',
	/* @gen:siteTheme end */
};
export const IS_DARK_SITE = siteTheme.mode === 'dark';

// Surfaces and text that follow the site's mode, as color-slot classes written
// out in full (Tailwind can't see class names built at runtime). Text styled
// by .text-* classes or headings already follows --heading-color; these are for
// the backgrounds, borders and muted text around it.
export const siteTone = IS_DARK_SITE
	? {
			surface: 'bg-dark', // page-coloured panel (modal, mobile menu)
			card: 'bg-dark', // box on the page (form fields, /design cards): solid, so a select's native options stay readable
			overlay: 'bg-dark/80', // full-screen veil behind an overlay
			text: 'text-light',
			muted: 'text-light/60',
			border: 'border-light/20',
			borderHover: 'hover:border-light/40',
			track: 'bg-light/10', // faint fill behind a bar (/design spacing scale)
		}
	: {
			surface: 'bg-light',
			card: 'bg-white',
			overlay: 'bg-light/80',
			text: 'text-dark',
			muted: 'text-dark/60',
			border: 'border-dark/20',
			borderHover: 'hover:border-dark/40',
			track: 'bg-dark/10',
		};

// Colors of the notification and auto-response emails (data/config/contact.js
// reads them). Email clients can't use the site's CSS, so these are hexes,
// written by `npm run theme` from the same tokens: background = light, text =
// the heading color, accent = the first of the accent color, primary, heading
// color readable under white button text, surface and textMuted mixed from
// those. The starter's values come from the starter palette.
export const emailColors = {
	/* @gen:emailColors start */
	background: '#F1F1F1', // page and section background (light)
	surface: '#E3E7EB', // "Submission Details" box
	accent: '#025088', // top bar, eyebrow, buttons, textarea border (primary)
	text: '#001A2C', // body text (dark)
	textMuted: '#546571', // "Not provided"
	/* @gen:emailColors end */
};
