// scripts/lib/report.mjs
// The logic behind `npm run report`: what is actually built, read from the real
// files (screenshots in docs/, schemas, queries, page files, section
// components, seed files). Read-only, offline, no dependencies. Text checks
// only: schema and query files are read as text, never imported.

import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { readDocs } from './docs.mjs';
import { pageType, pageRoute, pageQueryName, toPascal } from './names.mjs';
import { countSeedNotes } from './seed.mjs';

// new-section writes this as the first line of every stub. /section deletes it
// once the component is real. Pre-1.4 stubs are recognised by LEGACY_STUB.
export const STUB_MARKER = '// @stub new-section: delete this line once the component is built (npm run report reads it)';
const STUB_RE = /@stub new-section/;
const LEGACY_STUB = /TODO \(\/section\): build the/;

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function pageFiles(slug) {
	const type = pageType(slug);
	const query = pageQueryName(slug);
	return {
		schema: `sanity/schemaTypes/${type}.js`,
		query: `data/queries/pages/${query}.js`,
		page: slug === 'home' ? 'app/(site)/page.js' : `app/(site)/${slug}/page.js`,
		componentDir: `components/sections/${slug === 'home' ? 'Home' : toPascal(slug)}`,
	};
}

// homePage -> home, agendasMinutesPage -> agendas-minutes
const typeToSlug = (t) => t.replace(/Page$/, '').replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^-/, '');

// A compound query returns { "page": ..., "<collection>": ... }.
export const isCompound = (queryText) => /"page"\s*:/.test(queryText || '');

// The keys at the top level of a compound query's projection: { "page": ..., "testimonials": ... }
// -> ['page', 'testimonials']. Scans from the template literal's first brace, tracking {[( depth,
// so keys inside nested projections ("ogImage": ...) are not counted.
export function topLevelKeys(queryText) {
	const text = queryText || '';
	const start = text.indexOf('{', Math.max(0, text.indexOf('`')));
	const keys = [];
	if (start < 0) return keys;
	let depth = 0;
	for (let i = start; i < text.length; i++) {
		const ch = text[i];
		if (ch === '{' || ch === '[' || ch === '(') depth++;
		else if (ch === '}' || ch === ']' || ch === ')') {
			if (--depth === 0) break;
		} else if (ch === '"') {
			const end = text.indexOf('"', i + 1);
			if (end < 0) break;
			if (depth === 1 && /^\s*:/.test(text.slice(end + 1))) keys.push(text.slice(i + 1, end));
			i = end;
		}
	}
	return keys;
}

// Page-file reads that don't match the query's shape. On a compound query the
// collection keys (data?.testimonials) are read from data directly and are fine;
// anything else read from data (data?.title, data?.hero) belongs under data?.page.
export function findTraps(pageText, compound, queryText) {
	const traps = [];
	if (!pageText) return traps;
	if (compound) {
		const ok = new Set(topLevelKeys(queryText));
		ok.add('page');
		const direct = [...new Set([...pageText.matchAll(/data\?\.([A-Za-z_]\w*)/g)].map((m) => m[1]).filter((k) => !ok.has(k)))].map((k) => `data?.${k}`);
		if (direct.length) traps.push(`compound query, but the page reads ${direct.join(', ')} (should be data?.page?.…): it silently falls back to the placeholder`);
		// `const { page, serviceOfferings } = data || {}` is correct: those are the
		// query's own top-level keys. Flag only names that aren't (groups like hero).
		const wrong = new Set();
		let bare = false;
		for (const m of pageText.matchAll(/(\{[^{}]*\}|\w+)\s*=\s*data\s*(?:\|\||\?\?)/g)) {
			if (!m[1].startsWith('{')) { bare = true; continue; }
			for (const part of m[1].slice(1, -1).split(',')) {
				const name = part.trim().replace(/^\.\.\./, '').split(/[\s:=]/)[0];
				if (name && !part.trim().startsWith('...') && !ok.has(name)) wrong.add(name);
			}
		}
		if (wrong.size) traps.push(`compound query, but the page destructures ${[...wrong].join(', ')} from data itself (groups come from data?.page || {})`);
		else if (bare) traps.push('compound query, but the page assigns data itself to a variable (groups come from data?.page || {})');
	} else if (/data\?\.page\?\./.test(pageText)) {
		traps.push('standalone query, but the page reads data?.page?.… (the query has no "page" key): it always falls back');
	}
	return traps;
}

// Build the report. `only` limits it to some page slugs.
export function buildReport(root, { only = [] } = {}) {
	const P = (rel) => path.join(root, rel);
	const read = (rel) => (existsSync(P(rel)) ? readFileSync(P(rel), 'utf8') : null);

	const { pages: shotPages, problems } = readDocs(P('docs'));
	const index = read('sanity/schemaTypes/index.js') || '';
	const registered = [...index.matchAll(/^import (\w+Page) from/gm)].map((m) => typeToSlug(m[1]));

	// Screenshot pages first (docs order: home first), then registered pages with none.
	const slugs = [...shotPages.map((p) => p.slug), ...registered.filter((s) => !shotPages.some((p) => p.slug === s))];
	const unknown = only.filter((s) => !slugs.includes(s));

	const pages = [];
	for (const slug of slugs) {
		if (only.length && !only.includes(slug)) continue;
		const files = pageFiles(slug);
		const schemaText = read(files.schema);
		const queryText = read(files.query);
		const pageText = read(files.page);
		const compound = isCompound(queryText);

		const seedRel = `docs/seed/${slug}.json`;
		let seed = null;
		if (existsSync(P(seedRel))) {
			try {
				seed = { file: seedRel, openNotes: countSeedNotes(JSON.parse(read(seedRel))), valid: true };
			} catch {
				seed = { file: seedRel, openNotes: 0, valid: false };
			}
		}

		const shots = shotPages.find((p) => p.slug === slug);
		const sections = (shots?.sections || []).map((s) => {
			const compRel = `${files.componentDir}/${s.component}.js`;
			const compText = read(compRel);
			const checks = {
				// A field assigned to the section's group (.claude/skills/schema/conventions.md: one object field per group).
				schema: !!schemaText && new RegExp(`group:\\s*['"]${esc(s.group)}['"]`).test(schemaText),
				query: !!queryText && new RegExp(`\\b${esc(s.group)}\\b`).test(queryText),
				component: compText != null,
				real: compText != null && !STUB_RE.test(compText) && !LEGACY_STUB.test(compText),
				rendered: !!pageText && new RegExp(`<${esc(s.component)}\\b`).test(pageText),
				props: !!pageText && new RegExp(`\\{\\s*\\.\\.\\.\\s*${esc(s.group)}\\b`).test(pageText),
			};
			let status;
			if (!checks.component) status = 'missing';
			else if (!checks.real) status = 'stubbed';
			else if (Object.values(checks).every(Boolean)) status = 'done';
			else status = 'needs wiring';
			return { order: s.num, section: s.section, group: s.group, component: s.component, screenshot: s.file, componentFile: compRel, checks, status };
		});

		pages.push({
			slug,
			route: pageRoute(slug),
			type: pageType(slug),
			files: { schema: files.schema, query: files.query, page: files.page },
			exists: { schema: schemaText != null, query: queryText != null, page: pageText != null },
			registered: registered.includes(slug),
			screenshots: !!shots,
			compound,
			seed,
			traps: findTraps(pageText, compound, queryText),
			sections,
		});
	}

	const all = pages.flatMap((p) => p.sections);
	const count = (st) => all.filter((s) => s.status === st).length;
	const summary = {
		pages: pages.length,
		sections: all.length,
		done: count('done'),
		stubbed: count('stubbed'),
		needsWiring: count('needs wiring'),
		missing: count('missing'),
		traps: pages.reduce((n, p) => n + p.traps.length, 0),
		openNotes: pages.reduce((n, p) => n + (p.seed?.openNotes || 0), 0),
	};
	return { pages, summary, unknown, docsProblems: problems };
}
