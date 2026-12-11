// scripts/review-save.mjs
// /review step 4 (spec 16 B9): turns the three reviewers' replies into
// docs/reviews/<date>-review-<scope>.json (review.schema.json) and prints the
// short summary /review shows. Reads only files:
//
//   .review/context.json                 from npm run review-context (changed files, frames)
//   .review/spec.json, standards.json,   each reviewer's reply, saved verbatim by /review:
//   design.json                          { axis, notes, findings: [{ severity, file, line,
//                                        finding, suggestion }], mergeDanger (spec only) }
//
// Fixed rules: a ```json fence around a reply is dropped; finding ids are
// <axis>-01, -02... in the reviewer's order; a missing reply is recorded as
// ran: false. Refuses an existing review file unless --force. Validates what it
// writes.
//
//   npm run review-save -- <scope> [--force]

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs, c, fail, info, ok, warn } from './lib/args.mjs';
import { validateFile } from './lib/validate.mjs';

const root = process.cwd();
const WORK = '.review';
const AXES = ['spec', 'standards', 'design'];
const args = parseArgs(process.argv.slice(2));
const scope = args._[0];
if (!scope || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(scope)) {
	fail('Usage: npm run review-save -- <scope> [--force]. The scope is lowercase-hyphen: a section key (01-home-page-hero), a page key, working-tree, or a range slug (main-head).');
}

const contextFile = path.join(root, WORK, 'context.json');
if (!existsSync(contextFile)) fail(`No ${WORK}/context.json: run npm run review-context first (/review step 1).`);
const context = JSON.parse(readFileSync(contextFile, 'utf8'));

// ── Replies ──────────────────────────────────────────────────────────────────
const axes = [];
const findings = [];
let mergeDanger = null;
const problems = [];
for (const axis of AXES) {
	const rel = `${WORK}/${axis}.json`;
	if (!existsSync(path.join(root, rel))) {
		axes.push({ axis, ran: false, notes: [`No reply saved (${rel}).`] });
		continue;
	}
	const text = readFileSync(path.join(root, rel), 'utf8')
		.trim()
		.replace(/^```(?:json)?\s*\n/, '')
		.replace(/\n```$/, '');
	let reply;
	try {
		reply = JSON.parse(text);
	} catch (error) {
		problems.push(`${rel}: not valid JSON (${error.message})`);
		continue;
	}
	if (reply?.axis !== axis) problems.push(`${rel}: axis is ${JSON.stringify(reply?.axis)}, expected "${axis}"`);
	if (!Array.isArray(reply?.findings)) problems.push(`${rel}: findings is not an array`);
	const notes = Array.isArray(reply?.notes) ? reply.notes : [];
	axes.push({ axis, ran: true, notes });
	(Array.isArray(reply?.findings) ? reply.findings : []).forEach((f, i) => {
		findings.push({
			id: `${axis}-${String(i + 1).padStart(2, '0')}`,
			axis,
			severity: f?.severity,
			file: f?.file ?? null,
			line: f?.line ?? null,
			finding: f?.finding,
			suggestion: f?.suggestion,
		});
	});
	if (axis === 'spec' && reply?.mergeDanger) mergeDanger = reply.mergeDanger;
}
if (problems.length) fail(`Replies not saved:\n  ${problems.join('\n  ')}\nAsk that reviewer again for the reply shape in .claude/agents/reviewer.md.`);

// ── Write ────────────────────────────────────────────────────────────────────
const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const id = `${date}-review-${scope}`;
const rel = `docs/reviews/${id}.json`;
if (existsSync(path.join(root, rel)) && !args.force) fail(`${rel} exists. Use another scope, or -- ${scope} --force to replace it.`);

const review = {
	$schema: '../schemas/review.schema.json',
	schemaVersion: 1,
	id,
	date,
	createdAt: now.toISOString().replace(/\.\d{3}Z$/, 'Z'),
	scope,
	range: context.range ?? null,
	changedFiles: context.changedFiles || [],
	frames: context.frames || [],
	axes,
	findings,
	mergeDanger,
};
mkdirSync(path.join(root, 'docs/reviews'), { recursive: true });
writeFileSync(path.join(root, rel), `${JSON.stringify(review, null, '\t')}\n`);
const check = validateFile(root, rel, 'review.schema.json');
if (!check.ok) {
	fail(`${rel} fails its schema (the file is kept so you can see it):\n  ${check.errors.map((e) => `${e.path} ${e.message}`).join('\n  ')}`);
}

// ── Summary ──────────────────────────────────────────────────────────────────
console.log(c.bold(`\nReview ${scope}`));
for (const a of axes) {
	const own = findings.filter((f) => f.axis === a.axis);
	const counts = ['blocker', 'major', 'minor'].map((s) => [s, own.filter((f) => f.severity === s).length]).filter(([, n]) => n);
	console.log(`\n${c.bold(a.axis)}: ${a.ran ? (own.length ? counts.map(([s, n]) => `${n} ${s}`).join(', ') : 'no findings') : c.yellow('not run')}`);
	for (const f of own) console.log(`  ${f.id}  ${f.severity.padEnd(7)} ${f.file ? `${f.file}${f.line ? `:${f.line}` : ''}: ` : ''}${f.finding}`);
	for (const n of a.notes) console.log(`  ${c.dim(`note: ${n}`)}`);
}
const gaps = review.frames.filter((f) => f.calls.length);
if (gaps.length) {
	warn(`Store gaps (the design axis compared without them):`);
	for (const g of gaps) for (const call of g.calls) info(`${g.frame} ${g.node}: ${call}`);
}
if (mergeDanger) console.log(`\n${c.bold('Merge danger:')} ${mergeDanger.door} door (${mergeDanger.doorNote}), ${mergeDanger.radius} blast radius (${mergeDanger.radiusNote}).`);
ok(rel);
