// data/config/designHosts.mjs
// Where /design and the floating ✦ badge show (spec 16 S4, F8): localhost and
// the dev preview host <slug>.latzwebdesign.com, where the client reviews the
// build. Everywhere else (the client's live domain, *.vercel.app) /design is
// a 404 and the badge is hidden. Decided by host, not NODE_ENV: the preview
// host runs a production build too. /handbook and /start-here stay dev-only.
//
// .mjs so the app (design layout, badge) and scripts/check.mjs share one rule,
// like redirects.mjs. A pure function: safe in server and client components.

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
const PREVIEW_SUFFIX = '.latzwebdesign.com';
const NOT_PREVIEW = ['www.latzwebdesign.com']; // Latz's own site, never a preview

/** @param {string | null | undefined} host - a Host header or hostname, port allowed */
export function isDesignHost(host) {
	const name = String(host || '')
		.toLowerCase()
		.replace(/:\d+$/, '');
	if (LOCAL_HOSTS.includes(name)) return true;
	return name.endsWith(PREVIEW_SUFFIX) && !NOT_PREVIEW.includes(name);
}
