// scripts/lib/cors.mjs
// The Sanity CORS origin comparison for `npm run check -- --launch` (spec 16 B14).
// Pure: no network, no Sanity. check.mjs feeds it the origins `sanity cors list`
// prints; tests feed it a fixture list.
//
// The launch list is exactly three origins: http://localhost:3000 (the embedded
// Studio), https://<domain> (apex) and https://www.<domain>. The dev preview
// origin (https://<slug>.latzwebdesign.com), Sanity's default http://localhost:3333
// and anything else are "extra" and named.

// Origins in the form CORS stores them: lowercase, no trailing slash.
const clean = (origin) => String(origin).trim().toLowerCase().replace(/\/+$/, '');

// The three origins a launched client must have, from the live host
// (www.<domain> or <domain>, as in NEXT_PUBLIC_SITE_URL).
export function expectedOrigins(host) {
	const apex = String(host || '').toLowerCase().replace(/^www\./, '');
	return ['http://localhost:3000', `https://${apex}`, `https://www.${apex}`];
}

// { ok, missing: [origin], extra: [origin] } for the origins Sanity has vs. expected.
export function compareCors(actual, expected) {
	const have = new Set((actual || []).map(clean).filter(Boolean));
	const want = new Set((expected || []).map(clean));
	const missing = [...want].filter((o) => !have.has(o));
	const extra = [...have].filter((o) => !want.has(o));
	return { ok: !missing.length && !extra.length, missing, extra };
}

// The origins in `sanity cors list` output (one per line, maybe with a
// credentials note beside it): every http(s) URL in the text.
export function parseCorsList(text) {
	return [...String(text || '').matchAll(/https?:\/\/[^\s,;)]+/gi)].map((m) => clean(m[0]));
}

// One line for the check: names every missing and extra origin.
export function describeCors({ ok, missing, extra }) {
	if (ok) return 'Sanity CORS is exactly localhost:3000, the apex and www';
	const parts = [];
	if (missing.length) parts.push(`missing ${missing.join(', ')}`);
	if (extra.length) parts.push(`extra ${extra.join(', ')} (sanity cors delete <origin>)`);
	return `Sanity CORS isn't exactly localhost:3000, apex and www: ${parts.join('; ')}`;
}
