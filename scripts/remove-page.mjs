#!/usr/bin/env node
// scripts/remove-page.mjs  (npm run remove-page -- <slug>)
// Reverses new-page: deletes the page's schema, query, page file/route and its
// section components, and de-registers it from schemaTypes/index.js,
// sanity/structure.js and sanity/presentation.js. Does NOT touch navigation
// content. Pure Node. Use when the design drops a starter page (home, about,
// services, contact) or to undo a scaffolded one.
//
//   npm run remove-page -- services
//   npm run remove-page -- services --dry-run
//
// A dynamic route (npm run remove-page -- "blog/[slug]") loses its page file,
// detail and slugs queries, section components and mainDocuments entry. Its
// collection schema goes too only while it is still new-page's untouched stub
// and no other query reads the type; otherwise it stays (it may hold content).
//
// /schema calls this (after confirming with Jordan) for pages the design cuts.

import { readFileSync, existsSync, rmSync, rmdirSync, readdirSync, globSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, c, step, ok, warn, info, fail } from './lib/args.mjs';
import { readText, writeText } from './lib/text.mjs';
import { slugify, pageType, toPascal, pageQueryName } from './lib/names.mjs';
import { findPage, pageFolderName, collectionQueryNames, dynamicRouteParent, presentationRoute, COLLECTION_STUB_MARKER } from './lib/routes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (rel) => path.join(ROOT, rel);

const args = parseArgs(process.argv.slice(2));
const DRY = !!args['dry-run'];
const raw = String(args._[0] || '').replace(/^\/+|\/+$/g, '');
if (!raw) fail('Usage: npm run remove-page -- <slug | "parent/[slug]"> [--dry-run]');

guardStarter();

const found = findPage(ROOT, raw);
const dynamic = found?.key.endsWith('/[slug]') || raw.endsWith('/[slug]') ? (found?.key ?? raw) : null;
const slug = dynamic ?? slugify(raw);
const pending = [];
let kept = ''; // why a collection schema stayed

if (dynamic) planDynamicRoute(dynamic);
else planPage();

if (!pending.length) {
	info('Nothing to remove; page not found.');
} else if (DRY) {
	for (const [label] of pending) info(`would ${label}`);
} else {
	for (const [label, fn] of pending) {
		fn();
		ok(label);
	}
	if (kept) warn(kept);
	warn('Navigation content is not touched. Remove this page from the navigation document / initialValue if needed.');
}
console.log('');

// ════════════════════════════════════════════════════════════════════════════

function planPage() {
	const type = pageType(slug);
	const queryName = pageQueryName(slug);
	step('remove-page', `${c.bold(slug)}  ${c.dim(type)}`);
	queueDelete(`sanity/schemaTypes/${type}.js`);
	queueDelete(`data/queries/pages/${queryName}.js`);
	queueDelete(slug === 'home' ? 'app/(site)/page.js' : `app/(site)/${slug}`);
	queueDelete(`components/sections/${slug === 'home' ? 'Home' : toPascal(slug)}`);
	editBarrel(type);
	editStructure(type);
	editPresentation(type);
}

function planDynamicRoute(key) {
	const parent = dynamicRouteParent(key);
	const route = presentationRoute(parent);
	const read = (rel) => (existsSync(P(rel)) ? readFileSync(P(rel), 'utf8') : '');
	// The collection type: from the mainDocuments filter, else the page's query import.
	const entry = read('sanity/presentation.js')
		.split('\n')
		.find((l) => !l.trim().startsWith('//') && l.includes(`route: '${route}'`));
	const type = entry?.match(/_type == "(\w+)"/)?.[1] ?? read(`app/(site)/${key}/page.js`).match(/data\/queries\/(\w+)\/FETCH_\w+_SLUGS_QUERY/)?.[1];

	step('remove-page', `${c.bold(key)}  ${c.dim(`dynamic route${type ? ` · ${type}` : ''}`)}`);
	queueDelete(`app/(site)/${key}`);
	queueDelete(`components/sections/${pageFolderName(key)}`);
	queueEdit('sanity/presentation.js', `remove ${route} from mainDocuments in presentation.js`, (text) =>
		text
			.split('\n')
			.filter((l) => l.trim().startsWith('//') || !l.includes(`route: '${route}'`))
			.join('\n'),
	);
	if (!type) {
		kept = 'No collection type found for this route: remove its queries and schema by hand.';
	} else {
		const names = collectionQueryNames(type);
		const own = [`data/queries/${type}/${names.detail}.js`, `data/queries/${type}/${names.slugs}.js`];
		own.forEach(queueDelete);
		const schema = `sanity/schemaTypes/${type}.js`;
		const readers = globSync('data/queries/**/*.js', { cwd: ROOT })
			.map((f) => f.split(path.sep).join('/'))
			.filter((f) => !own.includes(f) && read(f).includes(`_type == "${type}"`));
		if (read(schema).includes(COLLECTION_STUB_MARKER) && !readers.length) {
			queueDelete(schema);
			editBarrel(type);
			editStructure(type);
		} else {
			kept = `The ${type} collection stays (${readers.length ? `also read by ${readers.join(', ')}` : 'its schema is no longer a stub'}). Remove it by hand if nothing needs its content.`;
		}
	}
	// Folders the deletes leave empty.
	for (const dir of [`app/(site)/${parent}`, ...(type ? [`data/queries/${type}`] : [])]) {
		pending.push([`delete ${dir}/ if empty`, () => {
			if (existsSync(P(dir)) && !readdirSync(P(dir)).length) rmdirSync(P(dir));
		}]);
	}
}

function queueDelete(rel) {
	if (existsSync(P(rel))) pending.push([`delete ${rel}`, () => rmSync(P(rel), { recursive: true, force: true })]);
}

function queueEdit(rel, label, transform) {
	if (!existsSync(P(rel))) return;
	const { text, eol } = readText(P(rel));
	const next = transform(text);
	if (next == null || next === text) return;
	pending.push([label, () => writeText(P(rel), next, eol)]);
}

function editBarrel(type) {
	queueEdit('sanity/schemaTypes/index.js', `de-register ${type} in schemaTypes/index.js`, (text) =>
		text
			.split('\n')
			.filter((l) => !new RegExp(`^import ${type} from `).test(l) && l.trim() !== `${type},`)
			.join('\n'),
	);
}

function editStructure(type) {
	queueEdit('sanity/structure.js', `de-register ${type} in structure.js`, (text) => {
		let lines = text.split('\n');
		// Remove the sidebar listItem block (back from the .child line to S.listItem()).
		const childIdx = lines.findIndex((l) => l.includes(`schemaType('${type}')`));
		let removedIcon = null;
		const listIdx = lines.findIndex((l) => l.includes(`documentTypeListItem('${type}')`));
		if (listIdx !== -1) {
			let end = listIdx;
			while (end < lines.length - 1 && !lines[end].trim().endsWith(',')) end++;
			removedIcon = lines.slice(listIdx, end + 1).join('\n').match(/\.icon\((\w+Icon)\)/)?.[1] ?? null;
			lines.splice(listIdx, end - listIdx + 1);
		} else if (childIdx !== -1) {
			let start = childIdx;
			while (start > 0 && !lines[start].includes('S.listItem()')) start--;
			for (let i = start; i <= childIdx; i++) {
				const m = lines[i].match(/\.icon\((\w+Icon)\)/);
				if (m) removedIcon = m[1];
			}
			lines.splice(start, childIdx - start + 1);
		}
		// Remove the singletonTypes entry.
		lines = lines.filter((l) => l.trim() !== `'${type}',`);
		// Remove the icon import if nothing else uses that icon now.
		if (removedIcon && !lines.some((l) => !l.includes('import') && l.includes(removedIcon))) {
			lines = lines.filter((l) => !(l.includes('import') && l.includes(`{ ${removedIcon} }`)));
		}
		return lines.join('\n');
	});
}

function editPresentation(type) {
	queueEdit('sanity/presentation.js', `de-register ${type} in presentation.js`, (text) =>
		text
			.split('\n')
			.filter((l) => !new RegExp(`type: '${type}'`).test(l))
			.join('\n'),
	);
}

function guardStarter() {
	try {
		const pkg = JSON.parse(readFileSync(P('package.json'), 'utf8'));
		if (pkg.name === 'latz-starter') fail('remove-page is for client projects. This is the starter.');
	} catch (e) {
		if (/starter/.test(e.message)) throw e;
	}
}
