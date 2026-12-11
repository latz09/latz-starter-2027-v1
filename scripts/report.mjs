#!/usr/bin/env node
// scripts/report.mjs  (npm run report)
// What is actually built, read from the real files, not from anyone's summary.
// Per page: route and schema type (a dynamic route: route + collection type),
// the sections in page order (docs/figma.json's sections list, else the
// screenshots) and, for each, whether the schema group, the query projection,
// the component (stub or real) and the page wiring exist; copy state (seed
// file, open _todo); known traps (a compound query read as data?.title).
// Then the class check (spec 16 B12): classes Tailwind doesn't define,
// arbitrary values, marked one-offs, classes it can't check. Read-only, offline.
//
//   npm run report               every page
//   npm run report -- home about only those pages (blog/[slug] or blog-slug for a dynamic route)
//   npm run report -- --json     machine-readable, docs/schemas/report.schema.json
//
// Always exits 0: it reports, it doesn't gate. npm run check is the gate.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, c } from './lib/args.mjs';
import { slugify } from './lib/names.mjs';
import { buildReport } from './lib/report.mjs';
import { checkClasses } from './lib/classes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = parseArgs(process.argv.slice(2));
const only = args._.map(slugify).filter(Boolean);

const { pages, summary, unknown, docsProblems, figmaStatus } = buildReport(ROOT, { only });
const figmaFilled = figmaStatus === 'filled';
const classes = await checkClasses(ROOT);
delete classes.files;

if (args.json) {
	console.log(JSON.stringify({ schemaVersion: 1, createdAt: new Date().toISOString(), pages, summary, unknown, docsProblems, classes }, null, 2));
	process.exit(0);
}

const mark = (ok) => (ok ? c.green('✓') : c.red('✗'));
const COLS = ['schema', 'query', 'comp', 'real', 'page', 'props'];
const NAME_W = 28;
const COL_W = 8;
const STATUS = {
	done: c.green('done'),
	stubbed: c.yellow('stubbed'),
	'needs wiring': c.yellow('needs wiring'),
	missing: c.red('missing'),
};

console.log(c.bold('\nBuild report') + c.dim('  (from the files on disk)'));

if (!pages.length) console.log(c.dim('\n  No pages: no screenshots in docs/ and no *Page types in sanity/schemaTypes/index.js.'));

for (const pg of pages) {
	const kind = pg.kind === 'dynamic'
		? `dynamic route · collection ${pg.type || '(unknown: no slugs query in the page file)'}`
		: `${pg.type} · ${pg.compound ? 'compound query { page, … }' : 'standalone query'}`;
	console.log(`\n${c.bold(pg.key)}  ${c.dim(`${pg.route} · ${kind}`)}`);

	const missingFiles = Object.entries(pg.exists).filter(([k, ok]) => !ok && pg.files[k]).map(([k]) => `${k} (${pg.files[k]})`);
	const scaffold = pg.kind === 'dynamic' ? `npm run new-page -- "${pg.key}" --type ${pg.type || '<collectionType>'}` : `npm run new-page -- ${pg.slug}`;
	if (missingFiles.length) console.log(`  ${c.red('✗')} not scaffolded: ${missingFiles.join(', ')}  ${c.dim(scaffold)}`);
	else if (!pg.registered) console.log(`  ${c.yellow('!')} ${pg.type || 'type'} not in sanity/schemaTypes/index.js`);

	const copy = !pg.seed
		? c.dim('no seed file')
		: !pg.seed.valid
			? c.red(`${pg.seed.file} is not valid JSON`)
			: `${pg.seed.file}${pg.seed.openNotes ? c.yellow(` · ${pg.seed.openNotes} open _todo`) : c.green(' · no open _todo')}`;
	console.log(`  copy: ${copy}`);

	if (!pg.sections.length) {
		console.log(c.dim(figmaFilled
			? '  no sections listed for this page (docs/figma.json sections or screenshots in docs/), so its sections are unknown'
			: '  no screenshots in docs/ for this page, so its sections are unknown'));
	} else {
		console.log(c.dim(`  sections from ${pg.source === 'figma' ? 'docs/figma.json' : 'the screenshots in docs/'}`));
		console.log(c.dim(`  ${''.padEnd(NAME_W)}${COLS.map((col) => col.padEnd(COL_W)).join('')}`));
	}
	for (const s of pg.sections) {
		const k = s.checks;
		const name = `${String(s.order).padStart(2, '0')} ${s.section}`.padEnd(NAME_W);
		const cells = [k.schema, k.query, k.component, k.real, k.rendered, k.props].map((ok) => mark(ok) + ' '.repeat(COL_W - 1)).join('');
		console.log(`  ${name}${cells}${STATUS[s.status]}`);
	}

	for (const t of pg.traps) console.log(`  ${c.red('✗ trap:')} ${t}`);
}

if (unknown.length) {
	console.log(`\n${c.yellow('!')} no such page: ${unknown.join(', ')}`);
}
if (docsProblems.length) {
	console.log(`\n${c.yellow('!')} docs/ has naming problems (npm run docs lists them); those screenshots are not counted.`);
}

// ── Classes (spec 16 B12) ──────────────────────────────────────────────────
const at = (x) => `${x.file}:${x.line}`;
const runtime = classes.cantCheck.filter((n) => n.text.startsWith('built at runtime'));
console.log(c.bold('\nClasses') + c.dim('  (every className, checked by Tailwind with this config)'));
console.log(`  ${classes.undefined.length ? c.yellow(`${classes.undefined.length} undefined`) : c.green('0 undefined')}${c.dim(' (Tailwind makes no CSS for them)')}`);
for (const x of classes.undefined) console.log(`    ${x.cls}  ${c.dim(at(x))}`);
console.log(`  ${classes.arbitrary.length ? c.yellow(`${classes.arbitrary.length} arbitrary value(s)`) : c.green('0 arbitrary values')}${c.dim(' (add a theme key; components/design/ is not listed)')}`);
for (const x of classes.arbitrary) console.log(`    ${x.cls}  ${c.dim(at(x))}`);
for (const x of classes.badMarkers) console.log(`  ${c.yellow('!')} arbitrary-ok marker with no reason  ${c.dim(at(x))}`);
console.log(`  ${classes.marked.length} marked one-off(s)${c.dim(' (arbitrary-ok: <reason>)')}`);
for (const x of classes.marked) console.log(`    ${x.cls}  ${c.dim(`${at(x)} · ${x.reason}`)}`);
console.log(c.dim(`  ${classes.cantCheck.length} can't check (from a variable, or built at runtime; --json lists them)`));
for (const x of runtime) console.log(`    ${x.text}  ${c.dim(at(x))}`);

const s = summary;
console.log(c.bold('\nSummary'));
console.log(`  ${s.pages} page(s), ${s.sections} section(s): ${c.green(`${s.done} done`)}, ${c.yellow(`${s.stubbed} stubbed`)}, ${c.yellow(`${s.needsWiring} need wiring`)}, ${c.red(`${s.missing} missing`)}`);
if (s.traps) console.log(`  ${c.red(`${s.traps} trap(s)`)} to fix (see above)`);
if (s.openNotes) console.log(`  ${c.yellow(`${s.openNotes} open _todo`)} in docs/seed/`);
console.log(c.dim('\n  Columns: schema group exists · in the page query · component file · real (not the new-section stub) · rendered in the page file · props spread ({...group})'));
console.log('');
