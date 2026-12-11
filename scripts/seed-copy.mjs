#!/usr/bin/env node
// scripts/seed-copy.mjs  (npm run seed-copy)
// Writes the copy into docs/seed/*.json from docs/schema-plan.json (spec 16 B6):
// every `final` copy field gets the text of its copy ids from
// docs/figma-cache/<node>/copy.json, byte for byte, so /schema Phase 1 never
// retypes a string. Placeholder / missing / conflict fields are left out with a
// `copy:` note in `_todo`. Everything else in the seed files (title, seo, CTA
// urls, $image paths) is Claude's, and kept on every rerun. Rules:
// scripts/lib/seed-copy.mjs. Reads the plan and the store only, never Figma or
// Sanity.
//
//   npm run seed-copy               write the copy into docs/seed/ (refuses with an open decision)
//   npm run seed-copy -- --dry-run  list what it would write, write nothing
//   npm run seed-copy -- --check    every final copy value in docs/seed/ equals copy.json (exit 1 if not)
//
// Then: npm run seed -- --dry-run --offline

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, c, ok, info, warn, fail } from './lib/args.mjs';
import { copyLookup, validateFile } from './lib/validate.mjs';
import { buildSeedCopy, checkSeedCopy } from './lib/seed-copy.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLAN = 'docs/schema-plan.json';
const SEED = 'docs/seed';
const args = parseArgs(process.argv.slice(2));

try {
	const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
	if (pkg.name === 'latz-starter') fail('seed-copy is for client projects. This is the starter: it has no schema plan and no seed files.');
} catch (e) {
	if (e?.code !== 'ENOENT') throw e;
}

if (!existsSync(path.join(ROOT, PLAN))) fail(`Not found: ${PLAN}. The /schema analysis writes it (runbook A5.3).`);
const valid = validateFile(ROOT, PLAN, 'schema-plan.schema.json');
if (!valid.ok) fail(`${PLAN} fails its schema (fix it, then rerun):\n  ${valid.errors.map((e) => `${e.path} ${e.message}`).join('\n  ')}`);
const plan = JSON.parse(readFileSync(path.join(ROOT, PLAN), 'utf8'));
const opts = { lookup: copyLookup(ROOT, PLAN), seedDir: path.join(ROOT, SEED), seedRel: SEED };

if (args.check) {
	const bad = checkSeedCopy(plan, opts);
	if (!bad.length) {
		ok('Seed copy matches copy.json for every final copy field.');
		process.exit(0);
	}
	for (const b of bad) {
		if (b.expected === null) warn(b.path);
		else warn(`${b.path}\n      expected ${JSON.stringify(b.expected)}\n      found    ${JSON.stringify(b.actual)}`);
	}
	fail(`${bad.length} seed value(s) differ from copy.json. Rerun npm run seed-copy (never edit a copy value by hand).`);
}

const { files, fields, problems } = buildSeedCopy(plan, opts);
if (problems.length) {
	console.error(c.bold('\nProblems (nothing was written):'));
	for (const p of problems) console.error(`  ${c.red('✗')} ${p}`);
	process.exit(1);
}

for (const f of files) {
	const body = `${JSON.stringify(f.data, null, '\t')}\n`;
	const file = path.join(ROOT, f.rel);
	const same = existsSync(file) && readFileSync(file, 'utf8') === body;
	if (args['dry-run']) info(`would ${same ? 'leave' : existsSync(file) ? 'update' : 'create'} ${f.rel}`);
	else if (same) info(`${f.rel} unchanged`);
	else {
		mkdirSync(path.dirname(file), { recursive: true });
		writeFileSync(file, body);
		ok(f.rel);
	}
}
const todos = files.reduce((n, f) => n + (JSON.stringify(f.data).match(/"_todo":"[^"]*copy: /g) || []).length, 0);
info(`${fields.length} copy value(s) from copy.json${todos ? `; ${todos} object(s) with a copy: _todo (placeholder / missing / conflict)` : ''}.`);
if (args['dry-run']) info('Dry run: nothing was written.');
else console.log(c.dim('\nNext: add the non-copy fields (title, seo, CTA urls, $image), then npm run seed -- --dry-run --offline and npm run seed-copy -- --check\n'));
