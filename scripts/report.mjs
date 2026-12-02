#!/usr/bin/env node
// scripts/report.mjs  (npm run report)
// What is actually built, read from the real files, not from anyone's summary.
// Per page: route and schema type, the sections in screenshot order and, for
// each, whether the schema group, the query projection, the component (stub or
// real) and the page wiring exist; copy state (seed file, open _todo/_note);
// and known traps (a compound query read as data?.title). Read-only, offline.
//
//   npm run report               every page
//   npm run report -- home about only those pages
//   npm run report -- --json     machine-readable (skills and the reviewer read it)
//
// Always exits 0: it reports, it doesn't gate. npm run check is the gate.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, c } from './lib/args.mjs';
import { slugify } from './lib/names.mjs';
import { buildReport } from './lib/report.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = parseArgs(process.argv.slice(2));
const only = args._.map(slugify).filter(Boolean);

const { pages, summary, unknown, docsProblems } = buildReport(ROOT, { only });

if (args.json) {
	console.log(JSON.stringify({ pages, summary, unknown, docsProblems }, null, 2));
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
	console.log(`\n${c.bold(pg.slug)}  ${c.dim(`${pg.route} · ${pg.type} · ${pg.compound ? 'compound query { page, … }' : 'standalone query'}`)}`);

	const missingFiles = Object.entries(pg.exists).filter(([, ok]) => !ok).map(([k]) => `${k} (${pg.files[k]})`);
	if (missingFiles.length) console.log(`  ${c.red('✗')} not scaffolded: ${missingFiles.join(', ')}  ${c.dim(`npm run new-page -- ${pg.slug}`)}`);
	else if (!pg.registered) console.log(`  ${c.yellow('!')} not in sanity/schemaTypes/index.js`);

	const copy = !pg.seed
		? c.dim('no seed file')
		: !pg.seed.valid
			? c.red(`${pg.seed.file} is not valid JSON`)
			: `${pg.seed.file}${pg.seed.openNotes ? c.yellow(` · ${pg.seed.openNotes} open _todo/_note`) : c.green(' · no open notes')}`;
	console.log(`  copy: ${copy}`);

	if (!pg.screenshots) {
		console.log(c.dim('  no screenshots in docs/ for this page, so its sections are unknown'));
	}
	if (pg.sections.length) {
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

const s = summary;
console.log(c.bold('\nSummary'));
console.log(`  ${s.pages} page(s), ${s.sections} section(s): ${c.green(`${s.done} done`)}, ${c.yellow(`${s.stubbed} stubbed`)}, ${c.yellow(`${s.needsWiring} need wiring`)}, ${c.red(`${s.missing} missing`)}`);
if (s.traps) console.log(`  ${c.red(`${s.traps} trap(s)`)} to fix (see above)`);
if (s.openNotes) console.log(`  ${c.yellow(`${s.openNotes} open _todo/_note`)} in docs/seed/`);
console.log(c.dim('\n  Columns: schema group exists · in the page query · component file · real (not the new-section stub) · rendered in the page file · props spread ({...group})'));
console.log('');
