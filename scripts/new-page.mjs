#!/usr/bin/env node
// scripts/new-page.mjs  (npm run new-page -- <slug>)
// Scaffolds one page's boilerplate and registers it, so /schema only has to
// fill in the real section fields. Creates (skipping anything that exists):
//   - sanity/schemaTypes/<type>.js        title + SEO stub
//   - data/queries/pages/FETCH_<X>_PAGE_QUERY.js
//   - app/(site)/<slug>/page.js           (app/(site)/page.js for home)
// and registers the page in schemaTypes/index.js, sanity/structure.js and
// sanity/presentation.js. Idempotent: safe to run for every page in a build.
//
// A route ending in /[slug] (quote it in the shell) is a dynamic route, one
// page per item of a collection (spec 16 P2). It needs --type, the collection's
// document type (camelCase, singular). Creates app/(site)/<parent>/[slug]/page.js,
// the detail and slugs queries in data/queries/<type>/, and, when no schema
// defines the type yet, a collection stub registered in index.js and
// structure.js. presentation.js gets a mainDocuments entry. --title is the
// collection's sidebar title.
//
//   npm run new-page -- "blog/[slug]" --type blogPost
//
// --collection <type> makes a collection with no route of its own (a blog's
// categories): the same stub, registered in index.js and structure.js, nothing
// else. --title is its sidebar title.
//
//   npm run new-page -- --collection category --title Categories
//
//   npm run new-page -- agendas-minutes
//   npm run new-page -- agendas-minutes --title "Agendas & Minutes" --icon Documents
//   npm run new-page -- home --dry-run
//
// Pure Node. Matches each target file's own style (Sanity files 2-space,
// no semicolons; app files tabs). /schema calls it; run it by hand the same way.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, guardStarter, c, step, ok, warn, info, fail } from './lib/args.mjs';
import { readText, writeText, insertAfterLast, insertBeforeFirst } from './lib/text.mjs';
import { slugify, pageType, pageRoute, pageTitle, pageQueryName, toPascal, toTitle } from './lib/names.mjs';
import { collectionQueryNames, schemaDefining, DYNAMIC_ROUTE_RE, COLLECTION_STUB_MARKER, dynamicRouteParent, presentationRoute } from './lib/routes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (rel) => path.join(ROOT, rel);

const args = parseArgs(process.argv.slice(2));
const DRY = !!args['dry-run'];
const raw = String(args._[0] || '').replace(/^\/+|\/+$/g, '');
const collectionOnly = args.collection && args.collection !== true ? String(args.collection) : '';
const isDynamic = raw.includes('[');
const slug = isDynamic ? raw : slugify(raw);
if (!slug && !collectionOnly) fail('Usage: npm run new-page -- <slug> [--title "..."] [--icon IconName]\n  npm run new-page -- "<parent>/[slug]" --type <collectionType>\n  npm run new-page -- --collection <type> [--title "..."]');

guardStarter(ROOT, 'new-page', args);

const pending = []; // [label, fn] applied at the end unless --dry-run
const arg = (name) => (args[name] && args[name] !== true ? String(args[name]) : '');

if (collectionOnly) planCollection();
else if (isDynamic) planDynamicRoute();
else planPage();

// ── Apply ────────────────────────────────────────────────────────────────
if (!pending.length) {
	info('Nothing to do; everything is already in place.');
} else if (DRY) {
	for (const [label] of pending) info(`would ${label}`);
} else {
	for (const [label, fn] of pending) {
		fn();
		ok(label);
	}
}
console.log('');

// ════════════════════════════════════════════════════════════════════════════

function planPage() {
	const type = pageType(slug);
	const route = pageRoute(slug);
	const title = arg('title') || pageTitle(slug);
	const component = slug === 'home' ? 'Home' : toPascal(slug);
	const queryName = pageQueryName(slug);
	const icon = resolveIcon(arg('icon') || 'Document');

	step('new-page', `${c.bold(slug)}  ${c.dim(`${route} · ${type} · ${icon}Icon`)}`);

	createFile(`sanity/schemaTypes/${type}.js`, schemaStub(type, title));
	createFile(`data/queries/pages/${queryName}.js`, queryStub(type, queryName));
	createFile(slug === 'home' ? 'app/(site)/page.js' : `app/(site)/${slug}/page.js`, pageStub({ route, title, component, queryName }));

	registerBarrel(type);
	registerStructure(type, title, icon);
	registerPresentation(type, title, route);
}

function planDynamicRoute() {
	if (!DYNAMIC_ROUTE_RE.test(slug)) fail(`"${slug}" is not a route this script scaffolds: use <parent>/[slug] (lowercase-hyphen segments, quoted).`);
	const type = arg('type');
	if (!/^[a-z][a-zA-Z0-9]*$/.test(type) || /Page$/.test(type)) {
		fail(`A dynamic route needs --type: the collection's document type, camelCase and singular, not ending in "Page".\n  e.g. npm run new-page -- "${slug}" --type blogPost`);
	}
	const parent = dynamicRouteParent(slug);
	const title = arg('title') || toTitle(parent.split('/').pop());
	const itemTitle = toTitle(type.replace(/([a-z0-9])([A-Z])/g, '$1-$2'));
	const icon = resolveIcon(arg('icon') || 'Documents');
	const names = collectionQueryNames(type);

	step('new-page', `${c.bold(slug)}  ${c.dim(`dynamic route · ${type}`)}`);

	const defined = schemaDefining(ROOT, type);
	if (defined) {
		info(`${type} is already defined in ${defined}, leaving the schema and sidebar to it`);
		if (!/name:\s*['"]slug['"]/.test(readFileSync(P(defined), 'utf8'))) {
			warn(`${defined} has no "slug" field. Add { name: 'slug', type: 'slug', options: { source: 'title' } } or no item gets a page.`);
		}
	} else {
		createFile(`sanity/schemaTypes/${type}.js`, collectionSchemaStub(type, itemTitle));
		registerCollectionBarrel(type);
		registerCollectionStructure(type, title, icon);
	}
	createFile(`data/queries/${type}/${names.detail}.js`, detailQueryStub(type, names.detail));
	createFile(`data/queries/${type}/${names.slugs}.js`, slugsQueryStub(type, names.slugs));
	createFile(`app/(site)/${slug}/page.js`, dynamicPageStub({ type, parent, names }));
	registerMainDocument(type, parent);
}

// A collection with no route: the stub, registered. Leaves an existing schema alone.
function planCollection() {
	const type = collectionOnly;
	if (!/^[a-z][a-zA-Z0-9]*$/.test(type) || /Page$/.test(type)) {
		fail(`--collection takes the document type, camelCase and singular, not ending in "Page": e.g. --collection category`);
	}
	const title = arg('title') || toTitle(type.replace(/([a-z0-9])([A-Z])/g, '$1-$2')) + 's';
	const itemTitle = toTitle(type.replace(/([a-z0-9])([A-Z])/g, '$1-$2'));
	const icon = resolveIcon(arg('icon') || 'Documents');

	step('new-page', `${c.bold(type)}  ${c.dim(`collection, no route · ${icon}Icon`)}`);

	const defined = schemaDefining(ROOT, type);
	if (defined) {
		info(`${type} is already defined in ${defined}, leaving the schema and sidebar to it`);
		return;
	}
	createFile(`sanity/schemaTypes/${type}.js`, collectionSchemaStub(type, itemTitle));
	registerCollectionBarrel(type);
	registerCollectionStructure(type, title, icon);
}

function createFile(rel, contents) {
	if (existsSync(P(rel))) {
		info(`${rel} exists, leaving it`);
		return;
	}
	pending.push([`create ${rel}`, () => {
		mkdirSync(path.dirname(P(rel)), { recursive: true });
		writeFileSync(P(rel), contents);
	}]);
}

// Edit a file through the pending queue, preserving its EOL.
function edit(rel, label, transform) {
	const { text, eol } = readText(P(rel));
	const next = transform(text);
	if (next == null || next === text) return; // already done
	pending.push([label, () => writeText(P(rel), next, eol)]);
}

function registerBarrel(type) {
	const rel = 'sanity/schemaTypes/index.js';
	edit(rel, `register ${type} in ${rel}`, (text) => {
		if (new RegExp(`\\b${type}\\b`).test(text)) return null;
		let out = insertAfterLast(text, /^import \w+Page from '\.\//, `import ${type} from './${type}'`);
		out = insertAfterLast(out, /^\s+\w+Page,\s*$/, `  ${type},`);
		return out;
	});
}

function registerStructure(type, title, icon) {
	const rel = 'sanity/structure.js';
	edit(rel, `register ${type} in ${rel}`, (text) => {
		if (new RegExp(`'${type}'`).test(text)) return null;
		let out = text;
		out = importIcon(out, icon);
		// singletonTypes set.
		out = insertAfterLast(out, /^\s+'\w+Page',\s*$/, `  '${type}',`);
		// Sidebar list item, before the first divider.
		const item = [
			`      S.listItem()`,
			`        .title('${title} Page')`,
			`        .icon(${icon}Icon)`,
			`        .child(S.document().schemaType('${type}').documentId('${type}')),`,
		].join('\n');
		out = insertBeforeFirst(out, 'S.divider()', item);
		return out;
	});
}

function importIcon(text, icon) {
	if (new RegExp(`@sanity/icons/${icon}'`).test(text)) return text;
	return insertAfterLast(text, /^import \{ \w+Icon \} from '@sanity\/icons\//, `import { ${icon}Icon } from '@sanity/icons/${icon}'`);
}

// Collections sit after the pages and before siteSettings / seoSettings.
function registerCollectionBarrel(type) {
	const rel = 'sanity/schemaTypes/index.js';
	edit(rel, `register ${type} in ${rel}`, (text) => {
		if (new RegExp(`^import ${type} from `, 'm').test(text)) return null;
		const lines = text.split('\n');
		const importAt = lines.findIndex((l) => /^import (siteSettings|seoSettings) /.test(l));
		if (importAt === -1) throw new Error(`seoSettings import not found in ${rel}`);
		lines.splice(importAt, 0, `import ${type} from './${type}'`);
		const listAt = lines.findIndex((l) => /^\s+(siteSettings|seoSettings),/.test(l));
		if (listAt === -1) throw new Error(`seoSettings entry not found in ${rel}`);
		lines.splice(listAt, 0, `  ${type},`);
		return lines.join('\n');
	});
}

// Sidebar list for the collection, in the block above Leads.
function registerCollectionStructure(type, title, icon) {
	const rel = 'sanity/structure.js';
	edit(rel, `register ${type} in ${rel}`, (text) => {
		if (new RegExp(`documentTypeListItem\\('${type}'\\)`).test(text)) return null;
		const lines = importIcon(text, icon).split('\n');
		let at = lines.findIndex((l) => l.includes("documentTypeListItem('contactForm')"));
		while (at > 0 && !lines[at].includes('S.divider()')) at--;
		if (at <= 0) throw new Error(`couldn't find where collections go in ${rel}`);
		lines.splice(at, 0, [
			`      S.documentTypeListItem('${type}')`,
			`        .title('${title}')`,
			`        .icon(${icon}Icon),`,
		].join('\n'));
		return lines.join('\n');
	});
}

function registerMainDocument(type, parent) {
	const rel = 'sanity/presentation.js';
	const route = presentationRoute(parent);
	edit(rel, `add ${route} to mainDocuments in ${rel}`, (text) => {
		const lines = text.split('\n');
		if (lines.some((l) => !l.trim().startsWith('//') && l.includes(`route: '${route}'`))) return null;
		const startIdx = lines.findIndex((l) => l.includes('mainDocuments = defineDocuments(['));
		const closeIdx = lines.findIndex((l, i) => i > startIdx && l.trim() === ']);');
		if (startIdx === -1 || closeIdx === -1) throw new Error(`mainDocuments not found in ${rel}`);
		lines.splice(closeIdx, 0, `\t{ route: '${route}', filter: \`_type == "${type}" && slug.current == $slug\` },`);
		return lines.join('\n');
	});
}

function registerPresentation(type, title, route) {
	const rel = 'sanity/presentation.js';
	edit(rel, `register ${type} in ${rel}`, (text) => {
		if (new RegExp(`type: '${type}'`).test(text)) return null;
		const lines = text.split('\n');
		const startIdx = lines.findIndex((l) => l.includes('const PAGES = ['));
		if (startIdx === -1) throw new Error('PAGES array not found in presentation.js');
		const closeIdx = lines.findIndex((l, i) => i > startIdx && l.trim() === '];');
		if (closeIdx === -1) throw new Error('end of PAGES array not found');
		lines.splice(closeIdx, 0, `\t{ type: '${type}', title: '${title}', route: '${route}' },`);
		return lines.join('\n');
	});
}

// ── Stubs (match each file's own style) ──────────────────────────────────────
function schemaStub(type, title) {
	return `// schemaTypes/${type}.js
// Stub — title + SEO only. /schema Phase 1 replaces this with the real section
// fields (one object field per screenshot group) once docs/ is in.

import { seoField } from './partials/seoField'

export default {
  name: '${type}',
  type: 'document',
  title: '${title} Page',
  groups: [{ name: 'seo', title: '🔍 SEO' }],
  fields: [
    {
      name: 'title',
      type: 'string',
      title: 'Title',
      initialValue: '${title}',
    },
    ...seoField.map((f) => ({ ...f, group: 'seo' })),
  ],
  preview: {
    select: { title: 'title' },
  },
}
`;
}

function queryStub(type, queryName) {
	return `export const ${queryName} = \`*[_type == "${type}" && _id == "${type}"][0]{
  title,
  seo{
    title,
    description,
    keywords,
    ogImage{ asset->{url}, hotspot },
    noIndex,
  }
}\`
`;
}

function pageStub({ route, title, component, queryName }) {
	return `import { buildPageMetadata as BPM } from '@/utils/seo/buildPageMetadata';
import { fetchContent as fc } from '@/utils/cms/fetchContent';
import { ${queryName} as Q } from '@/data/queries/pages/${queryName}';
import PageContainer from '@/components/animations/PageContainer';
import Section from '@/components/layout/Section';

export async function generateMetadata() {
\treturn BPM({ slug: '${route}', query: Q });
}

const ${component} = async () => {
\tconst data = await fc(Q);

\treturn (
\t\t<PageContainer>
\t\t\t<Section className='h-screen-80 grid place-items-center'>
\t\t\t\t<h1>{data?.title ?? '${title}'}</h1>
\t\t\t</Section>
\t\t</PageContainer>
\t);
};

export default ${component};

export const revalidate = 10;
`;
}

function collectionSchemaStub(type, itemTitle) {
	return `// schemaTypes/${type}.js
${COLLECTION_STUB_MARKER}
// /schema replaces this with the real fields and deletes the line above.

import { seoField } from './partials/seoField'

export default {
  name: '${type}',
  type: 'document',
  title: '${itemTitle}',
  groups: [{ name: 'seo', title: '🔍 SEO' }],
  fields: [
    {
      name: 'title',
      type: 'string',
      title: 'Title',
      validation: (Rule) => Rule.required(),
    },
    {
      name: 'slug',
      type: 'slug',
      title: 'Slug',
      options: { source: 'title' },
      validation: (Rule) => Rule.required(),
    },
    ...seoField.map((f) => ({ ...f, group: 'seo' })),
  ],
  preview: {
    select: { title: 'title' },
  },
}
`;
}

// `title` stays at the top level: BPM falls back to it for the SEO title.
function detailQueryStub(type, queryName) {
	return `export const ${queryName} = \`*[_type == "${type}" && slug.current == $slug][0]{
  title,
  seo{
    title,
    description,
    keywords,
    ogImage{ asset->{url}, hotspot },
    noIndex,
  }
}\`
`;
}

function slugsQueryStub(type, queryName) {
	return `export const ${queryName} = \`*[_type == "${type}" && defined(slug.current)]{ "slug": slug.current }\`
`;
}

function dynamicPageStub({ type, parent, names }) {
	const component = toPascal(type);
	return `import { notFound } from 'next/navigation';
import { buildPageMetadata as BPM } from '@/utils/seo/buildPageMetadata';
import { fetchContent as fc } from '@/utils/cms/fetchContent';
import { sanityClient } from '@/utils/cms/sanityConnection';
import { ${names.detail} as Q } from '@/data/queries/${type}/${names.detail}';
import { ${names.slugs} as SLUGS_Q } from '@/data/queries/${type}/${names.slugs}';
import PageContainer from '@/components/animations/PageContainer';
import Section from '@/components/layout/Section';

export async function generateStaticParams() {
\t// Build time, no request scope: never fc() here (draftMode() throws).
\t// sanityClient is null with no Sanity project, so fall back to no params.
\tconst items = (await sanityClient?.fetch(SLUGS_Q)) || [];
\treturn items.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }) {
\tconst { slug } = await params;
\t// params: BPM falls back to the item's own title when it has no SEO title.
\t// Add itemImage: '<key>' when the type gets a main image.
\treturn BPM({ slug: \`/${parent}/\${slug}\`, query: Q, params: { slug } });
}

const ${component} = async ({ params }) => {
\tconst { slug } = await params;
\tconst data = await fc(Q, { slug });
\t// Unknown slug: the (site) 404, inside the normal shell.
\tif (!data) notFound();

\treturn (
\t\t<PageContainer>
\t\t\t<Section className='h-screen-80 grid place-items-center'>
\t\t\t\t<h1>{data?.title}</h1>
\t\t\t</Section>
\t\t</PageContainer>
\t);
};

export default ${component};

export const revalidate = 10;
`;
}

// ── Helpers ──────────────────────────────────────────────────────────────

// Return the icon name if it exists in the installed @sanity/icons, else fall
// back to Document (then Cog), warning. Icon name has no "Icon" suffix here.
function resolveIcon(name) {
	const clean = name.replace(/Icon$/, '');
	let available;
	try {
		const exportsMap = JSON.parse(readFileSync(P('node_modules/@sanity/icons/package.json'), 'utf8')).exports;
		available = new Set(Object.keys(exportsMap).filter((k) => k.startsWith('./') && k !== './package.json').map((k) => k.slice(2)));
	} catch {
		return clean; // node_modules not installed; trust the caller
	}
	if (available.has(clean)) return clean;
	for (const fb of ['Document', 'Cog']) if (available.has(fb)) {
		warn(`icon "${clean}" not found in @sanity/icons; using ${fb}. Check: node scripts/check-icon.mjs <name>`);
		return fb;
	}
	return clean;
}
