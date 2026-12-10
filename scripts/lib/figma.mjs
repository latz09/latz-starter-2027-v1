// scripts/lib/figma.mjs
// Small helpers for docs/figma.json (spec 16 B2), shared by the validator
// (scripts/lib/validate.mjs) and npm run docs (scripts/lib/docs.mjs).

// The node a Figma link points at, in the MCP's form ('12:345'), or null when
// the link has no node-id. URLs carry it as node-id=12-345.
export function nodeIdFromLink(link) {
	if (typeof link !== 'string') return null;
	try {
		const raw = new URL(link).searchParams.get('node-id');
		return raw ? raw.replace(/-/g, ':') : null;
	} catch {
		return null;
	}
}

// A page entry is a link (desktop only) or { desktop, mobile?, sections? }.
// Returns { desktop, mobile, sections } with missing parts as null / [].
export function pageParts(value) {
	if (typeof value === 'string') return { desktop: value, mobile: null, sections: [] };
	if (value && typeof value === 'object') {
		return {
			desktop: typeof value.desktop === 'string' ? value.desktop : null,
			mobile: typeof value.mobile === 'string' ? value.mobile : null,
			sections: Array.isArray(value.sections) ? value.sections : [],
		};
	}
	return { desktop: null, mobile: null, sections: [] };
}
