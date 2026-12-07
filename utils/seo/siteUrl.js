// utils/seo/siteUrl.js
// The site's origin, from NEXT_PUBLIC_SITE_URL: the one source for
// metadataBase, og:url, canonical URLs and JSON-LD (spec 16 F1). SEO Settings
// has no Site URL field any more: the env var is set per environment (preview
// host during the build, https://www.<domain> at launch, runbook B3), baked in
// at build time, and `npm run check -- --launch` verifies it.
//
// Fallbacks, so the site still builds before the variable is set: Vercel's
// deployment URL, then localhost.

const DEV_ORIGIN = 'http://localhost:3000';

function toOrigin(value) {
	if (!value) return null;
	try {
		return new URL(/^https?:\/\//.test(value) ? value : `https://${value}`).origin;
	} catch {
		return null;
	}
}

export const SITE_URL =
	toOrigin(process.env.NEXT_PUBLIC_SITE_URL) ||
	toOrigin(process.env.VERCEL_URL) ||
	DEV_ORIGIN;

// An absolute URL on this site, for fields that need one outside Next's
// metadata (JSON-LD). Metadata fields take a relative path: metadataBase
// resolves it.
export const absoluteUrl = (path = '/') => new URL(path, SITE_URL).href;
