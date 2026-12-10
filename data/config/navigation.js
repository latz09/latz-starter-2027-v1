import { IS_DARK_SITE } from './theme';

// Per-project: routes that need light-on-dark nav styling (exact paths only:
// a dynamic route like /blog/[slug] can't be listed, use DARK_NAV_EVERYWHERE).
export const DARK_NAV_ROUTES = ['/about'];

// Dark nav on every page, dynamic routes included. Follows the site's mode
// (siteTheme in data/config/theme.js); set it to true by hand for a light site
// whose nav is dark everywhere.
export const DARK_NAV_EVERYWHERE = IS_DARK_SITE;

export const isDarkNav = (pathname) => DARK_NAV_EVERYWHERE || DARK_NAV_ROUTES.includes(pathname);

// Placeholder nav links for display/design purposes before this project is
// wired to the CMS. isButton: true marks the CTA link.
export const PLACEHOLDER_NAV_LINKS = [
	{ label: 'Home', url: '/', isButton: false },
	{ label: 'About', url: '/about', isButton: false },
	{ label: 'Services', url: '/services', isButton: false },
	{ label: 'Contact', url: '/contact', isButton: true },
];

// True once a Sanity project ID is set (new-client.mjs writes it to
// .env.local). Until then the nav uses PLACEHOLDER_NAV_LINKS. Once connected,
// getNavLinks.js still falls back to the placeholders while the Navigation
// document is empty, so there's nothing to flip by hand.
// Read by getNavLinks.js (server-only). Kept here so the client-safe and
// server-only files agree on one value.
export const USE_CMS = Boolean(process.env.NEXT_PUBLIC_SANITY_PROJECT_ID);