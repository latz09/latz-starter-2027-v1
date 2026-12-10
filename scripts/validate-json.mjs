#!/usr/bin/env node
// scripts/validate-json.mjs  (npm run validate)
// Shape check for the project's JSON files (decision 0030, spec 16 B22). Read-only.
//
//   npm run validate                      every file a docs/schemas/index.json glob matches
//   npm run validate -- <file>...         these files (schema from the registry, or
//                                         <type>.schema.json for docs/schemas/examples/<type>.*.json)
//   npm run validate -- <file> --schema <type>   a file the registry doesn't cover
//   npm run validate -- --examples        self-test: every *.valid*.json example passes,
//                                         every *.broken*.json example fails
//
// Errors name the file and the field path. Exit 1 on any failure.
// npm run check runs the same validation on every registered file.

import { readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, c } from './lib/args.mjs';
import { registeredFiles, schemaFor, validateFile, compileAll, EXAMPLES_DIR } from './lib/validate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = parseArgs(process.argv.slice(2));
const rel = (f) => path.relative(ROOT, path.resolve(f)).split(path.sep).join('/');

const schemaProblems = compileAll(ROOT);
if (schemaProblems.length) {
	for (const p of schemaProblems) console.error(`${c.red('✗')} ${p}`);
	process.exit(1);
}

let failed = 0;

function report(file, schema, { ok, errors }, { expectFail = false } = {}) {
	const pass = expectFail ? !ok : ok;
	if (!pass) failed++;
	const mark = pass ? c.green('✓') : c.red('✗');
	const note = expectFail ? (ok ? 'passed, but it is a broken example and must fail' : `fails as it should (${errors.length} error${errors.length === 1 ? '' : 's'})`) : ok ? 'ok' : `${errors.length} error${errors.length === 1 ? '' : 's'}`;
	console.log(`${mark} ${file} ${c.dim(`(${schema})`)} ${note}`);
	for (const e of errors) console.log(`    ${expectFail ? c.dim(`${file}: ${e.path} ${e.message}`) : `${file}: ${c.bold(e.path)} ${e.message}`}`);
}

if (args.examples) {
	const dir = path.join(ROOT, EXAMPLES_DIR);
	const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
	if (!files.length) console.log(c.dim(`no examples in ${EXAMPLES_DIR}/`));
	for (const name of files) {
		const file = `${EXAMPLES_DIR}/${name}`;
		const schema = schemaFor(ROOT, file);
		const expectFail = /\.broken\b/.test(name);
		if (!schema) {
			failed++;
			console.log(`${c.red('✗')} ${file}: no ${name.split('.')[0]}.schema.json for it`);
			continue;
		}
		report(file, schema, validateFile(ROOT, file, schema), { expectFail });
	}
} else {
	const targets = args._.length
		? args._.map((f) => ({ file: rel(f), schema: args.schema ? `${String(args.schema).replace(/\.schema\.json$/, '')}.schema.json` : schemaFor(ROOT, rel(f)) }))
		: registeredFiles(ROOT);
	if (!targets.length) console.log(c.dim('No JSON files to validate (none match docs/schemas/index.json yet).'));
	for (const { file, schema } of targets) {
		if (!existsSync(path.join(ROOT, file))) {
			failed++;
			console.log(`${c.red('✗')} ${file}: file not found`);
		} else if (!schema) {
			failed++;
			console.log(`${c.red('✗')} ${file}: no schema for it (not in docs/schemas/index.json; pass --schema <type>)`);
		} else report(file, schema, validateFile(ROOT, file, schema));
	}
}

if (failed) {
	console.log(`\n${c.red(`${failed} file${failed === 1 ? '' : 's'} failed.`)}`);
	process.exit(1);
}
