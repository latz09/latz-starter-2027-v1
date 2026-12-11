// scripts/review-context.mjs
// /review step 1 (spec 16 B9): gathers what the three fresh reviewers read, as
// files in .review/ (gitignored, emptied on every run), so no big diff passes
// through a prompt:
//
//   .review/diff.patch         git diff (the range, or HEAD for the working tree)
//                              plus every untracked file's text under
//                              "--- new file: <path>" (over 300 lines: listed only)
//   .review/plan-<key>.json    each section's docs/schema-plan.json entry, verbatim
//   .review/context.json       changed files and frames (read by review-save)
//   .review/context.md         the same for the reviewers, also printed
//
// Frames: for each target (a schema-plan section key or id, or a node id) the
// desktop node and mobileNode, and whether the store (docs/figma-cache/) has
// the design context and screenshot.png. A gap names the calls that fill it;
// nothing here reads Figma or reconstructs a design.
//
//   npm run review-context -- [<section key | section id | node>...] [--range <a..b>]

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { c, fail, info, ok } from './lib/args.mjs';
import { contextDir, isNodeId, nodeFileKey, readJson, screenshotPath, toNodeId } from './lib/figma-store.mjs';

const root = process.cwd();
const WORK = '.review';
const PLAN = 'docs/schema-plan.json';
const MAX_NEW_LINES = 300;
const SKIP = [/^node_modules\//, /^\.next\//, /^\.review\//, /(^|\/)package-lock\.json$/, /(^|\/)yarn\.lock$/, /(^|\/)pnpm-lock\.yaml$/];

// ── Arguments ────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
let range = null;
const targets = [];
for (let i = 0; i < argv.length; i++) {
	if (argv[i] === '--range') {
		range = argv[++i] || fail('--range needs a git range (main..HEAD).');
	} else if (argv[i].startsWith('--')) {
		fail(`Unknown flag ${argv[i]}. Usage: npm run review-context -- [<section key | section id | node>...] [--range <a..b>]`);
	} else targets.push(argv[i]);
}

// stderr is captured (line-ending warnings), shown only when git fails.
const git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });

// ── Changed files and the diff ───────────────────────────────────────────────
const STATUS = { M: 'modified', A: 'added', D: 'deleted', R: 'renamed', C: 'added', T: 'modified' };
let nameStatus;
let diff;
try {
	nameStatus = git(['diff', '--name-status', range || 'HEAD']);
	diff = git(['diff', range || 'HEAD']);
} catch (error) {
	fail(`git diff ${range || 'HEAD'} failed: ${String(error.stderr || error.message).trim().split('\n').pop()}`);
}
const changedFiles = [];
for (const line of nameStatus.split('\n').filter(Boolean)) {
	const parts = line.split('\t');
	const p = parts[parts.length - 1];
	if (!SKIP.some((re) => re.test(p))) changedFiles.push({ path: p, status: STATUS[parts[0][0]] || 'modified' });
}
const newTexts = [];
const bigNew = [];
if (!range) {
	for (const p of git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean)) {
		if (SKIP.some((re) => re.test(p))) continue;
		changedFiles.push({ path: p, status: 'new' });
		const buf = readFileSync(path.join(root, p));
		if (buf.includes(0)) {
			bigNew.push(`${p} (binary)`);
			continue;
		}
		const text = buf.toString('utf8');
		const lines = text.split('\n').length;
		if (lines > MAX_NEW_LINES) bigNew.push(`${p} (${lines} lines: read it)`);
		else newTexts.push(`--- new file: ${p}\n${text}${text.endsWith('\n') ? '' : '\n'}`);
	}
}

// ── Frames ───────────────────────────────────────────────────────────────────
const plan = readJson(root, PLAN);
const planSections = [];
for (const page of Array.isArray(plan?.pages) ? plan.pages : []) {
	for (const s of Array.isArray(page?.sections) ? page.sections : []) planSections.push({ page: page.key, section: s });
}

function frameState(target, section, frame, node) {
	const key = nodeFileKey(node);
	const dir = path.join(root, contextDir(key));
	const blocks = existsSync(dir) ? readdirSync(dir).filter((f) => /^\d+\.txt$/.test(f)).sort() : [];
	const designContext = blocks.length > 0;
	const screenshot = existsSync(path.join(root, screenshotPath(key)));
	const calls = [];
	if (!designContext) calls.push(`get_design_context (nodeId ${node}, excludeScreenshot: true), then: npm run figma-save -- get_design_context ${node} <the file Claude Code wrote>`);
	if (!screenshot) calls.push(`get_screenshot (nodeId ${node}), then: npm run figma-save -- get_screenshot ${node} <the file Claude Code wrote>`);
	return {
		entry: { target, section, frame, node, designContext, screenshot, calls },
		files: [...blocks.map((b) => `${contextDir(key)}/${b}`), ...(screenshot ? [screenshotPath(key)] : [])],
	};
}

const frames = [];
const frameFiles = [];
const planFiles = [];
const notes = [];
rmSync(path.join(root, WORK), { recursive: true, force: true });
mkdirSync(path.join(root, WORK), { recursive: true });

for (const target of targets) {
	const asNode = isNodeId(target) ? toNodeId(target) : null;
	const hit = planSections.find(({ section: s }) => s.key === target || s.id === target || (asNode && (s.node === asNode || s.mobileNode === asNode)));
	if (!hit && !asNode) {
		notes.push(`${target}: ${plan ? `not a section key, section id or node in ${PLAN}` : `no ${PLAN}, and not a node id`}. No plan entry and no frames for it.`);
		continue;
	}
	if (hit) {
		const rel = `${WORK}/plan-${hit.section.key}.json`;
		writeFileSync(path.join(root, rel), `${JSON.stringify({ page: hit.page, ...hit.section }, null, '\t')}\n`);
		planFiles.push(rel);
	} else notes.push(`${target}: node not in ${plan ? PLAN : `any plan (no ${PLAN})`}, so no plan entry. Frames: the node only.`);
	const nodes = hit ? [['desktop', hit.section.node], ['mobile', hit.section.mobileNode]] : [['desktop', asNode]];
	for (const [frame, node] of nodes) {
		if (!node) {
			notes.push(`${target}: no ${frame} node in the plan.`);
			continue;
		}
		const { entry, files } = frameState(target, hit ? hit.section.key : null, frame, node);
		frames.push(entry);
		frameFiles.push({ ...entry, files });
	}
}

// ── Write ────────────────────────────────────────────────────────────────────
const patch = [diff, ...newTexts].join(diff && !diff.endsWith('\n') ? '\n' : '');
writeFileSync(path.join(root, WORK, 'diff.patch'), patch);
const createdAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
writeFileSync(path.join(root, WORK, 'context.json'), `${JSON.stringify({ createdAt, range, changedFiles, frames, notes }, null, '\t')}\n`);

const md = [
	`# Review context (${createdAt})`,
	'',
	`Range: ${range || 'working tree (git diff HEAD + untracked files)'}`,
	`Diff: ${WORK}/diff.patch (${patch.split('\n').length} lines)`,
	'',
	'## Changed files',
	'',
	...(changedFiles.length ? changedFiles.map((f) => `- ${f.path} (${f.status})`) : ['None.']),
	...(bigNew.length ? ['', 'Untracked, not in diff.patch:', ...bigNew.map((b) => `- ${b}`)] : []),
	'',
	'## Plan entries',
	'',
	...(planFiles.length ? planFiles.map((p) => `- ${p}`) : ['None.']),
	'',
	'## Frames (from the store)',
	'',
	...(frameFiles.length
		? frameFiles.flatMap((f) => [
				`### ${f.frame} ${f.node}${f.section ? ` (${f.section})` : ''}`,
				'',
				`- design context: ${f.designContext ? 'yes' : 'NO'}`,
				`- screenshot.png: ${f.screenshot ? 'yes' : 'NO'}`,
				...f.files.map((p) => `- ${p}`),
				...f.calls.map((call) => `- missing, fill with: ${call}`),
				'',
			])
		: ['None.', '']),
	...(notes.length ? ['## Notes', '', ...notes.map((n) => `- ${n}`), ''] : []),
].join('\n');
writeFileSync(path.join(root, WORK, 'context.md'), md);

console.log(md);
const size = statSync(path.join(root, WORK, 'diff.patch')).size;
ok(`${WORK}/context.md, context.json, diff.patch (${size} bytes)${planFiles.length ? `, ${planFiles.length} plan entr${planFiles.length === 1 ? 'y' : 'ies'}` : ''}`);
if (!changedFiles.length) info('No changed files.');
console.log(c.dim('Next: the three reviewers (/review step 3), then npm run review-save -- <scope>.'));
