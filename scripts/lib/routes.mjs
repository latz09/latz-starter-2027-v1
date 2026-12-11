// scripts/lib/routes.mjs
// Finds page files by route key, for the scaffolding scripts. A route key is the
// folder path under app/(site), as docs/figma.json writes it: home, about,
// services/plumbing, blog/[slug]. Its filename-safe form (pageFileKey: blog-slug)
// is what screenshot names carry, so both forms find the same page.

import { existsSync, globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pageFileKey, slugify, toPascal } from './names.mjs';

const SITE = 'app/(site)';

// 'home' -> app/(site)/page.js, 'blog/[slug]' -> app/(site)/blog/[slug]/page.js
export const routePageFile = (key) => (key === 'home' ? `${SITE}/page.js` : `${SITE}/${key}/page.js`);

// components/sections/<folder>: home -> Home, blog/[slug] -> BlogSlug
export const pageFolderName = (key) => (key === 'home' ? 'Home' : toPascal(pageFileKey(key)));

// Every page under app/(site): [{ key, file }].
export function sitePages(root) {
	return globSync('**/page.js', { cwd: path.join(root, SITE) })
		.map((f) => f.split(path.sep).join('/'))
		.sort()
		.map((f) => {
			const key = f === 'page.js' ? 'home' : f.slice(0, -'/page.js'.length);
			return { key, file: routePageFile(key) };
		});
}

// 'blog/[slug]', 'blog-slug', 'About Us' -> { key, file }, or null when there is
// no such page file.
export function findPage(root, arg) {
	const raw = String(arg || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
	if (!raw) return null;
	if (existsSync(path.join(root, routePageFile(raw)))) return { key: raw, file: routePageFile(raw) };
	const wanted = raw.includes('/') || raw.includes('[') ? pageFileKey(raw) : slugify(raw);
	const hits = sitePages(root).filter((p) => pageFileKey(p.key) === wanted);
	return hits.length === 1 ? hits[0] : null;
}

// ── Dynamic routes (spec 16 B7) ──────────────────────────────────────────
export const DYNAMIC_ROUTE_RE = /^([a-z0-9]+(-[a-z0-9]+)*\/)+\[slug\]$/;

// First lines of a collection schema new-page wrote. While it is there,
// remove-page may delete the schema with the route.
export const COLLECTION_STUB_MARKER = '// @stub new-page collection';

export const dynamicRouteParent = (key) => key.replace(/\/\[slug\]$/, '');
export const presentationRoute = (parent) => `/${parent}/:slug`;

// caseStudy -> FETCH_CASE_STUDY_QUERY + FETCH_CASE_STUDY_SLUGS_QUERY
export function collectionQueryNames(type) {
	const upper = type.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();
	return { detail: `FETCH_${upper}_QUERY`, slugs: `FETCH_${upper}_SLUGS_QUERY` };
}

// The collection type a dynamic route's page file reads, from its slugs query
// import (data/queries/<type>/FETCH_…_SLUGS_QUERY), or null.
export const collectionTypeOf = (pageText) => String(pageText || '').match(/data\/queries\/(\w+)\/FETCH_\w+_SLUGS_QUERY/)?.[1] ?? null;

// The schema file that defines this document type, or null. The file need not
// carry the type's name (testimonials.js defines testimonial).
export function schemaDefining(root, type) {
	const dir = 'sanity/schemaTypes';
	const re = new RegExp(`(^ {2}name:\\s*['"]${type}['"])|(name:\\s*['"]${type}['"],\\s*type:\\s*['"]document['"])`, 'm');
	const files = globSync('*.js', { cwd: path.join(root, dir) }).sort();
	const hit = files.find((f) => f !== 'index.js' && (f === `${type}.js` || re.test(readFileSync(path.join(root, dir, f), 'utf8'))));
	return hit ? `${dir}/${hit}` : null;
}
