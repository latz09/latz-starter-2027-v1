// utils/insights/paths.js
// Path rules shared by the browser (what to record) and the server (what to
// accept), so both sides agree. Decision 0018.

export const MAX_PATH = 200;

// Never recorded as pages: Studio, API, Next internals and the dev-only
// guides. /design is the theme preview, not a page a visitor sees.
export const EXCLUDED_PREFIXES = [
	'/api',
	'/_next',
	'/latz-studio',
	'/design',
	'/handbook',
	'/start-here',
];

const PATH_SHAPE = /^\/[A-Za-z0-9\-._~/%]*$/;

// Pathname only (no query or hash), no trailing slash except the root.
// Returns null for anything that isn't a plain site path.
export const normalizePath = (value) => {
	if (typeof value !== 'string') return null;
	let path = value.split(/[?#]/)[0].trim();
	if (path.length > 1) path = path.replace(/\/+$/, '');
	if (!path || path.length > MAX_PATH || !PATH_SHAPE.test(path)) return null;
	return path;
};

export const isExcludedPath = (path) =>
	EXCLUDED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
