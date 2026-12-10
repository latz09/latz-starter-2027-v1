// scripts/figma-map.mjs
// Proposes docs/figma.json pages from the saved Figma frames (spec 16 B24,
// runbook A5.1). Reads only the store: raw/file.txt (the page list) and every
// saved canvas. No Figma calls, no Claude tokens, no guesses: the fixed rules
// are in scripts/lib/figma-map.mjs and docs/conventions/figma-store.md.
//
//   npm run figma-map                         print the proposal + the unmatched list
//   npm run figma-map -- --canvas 65:29       only that saved canvas
//   npm run figma-map -- --write [--tier essentials] [--style-guide <link | node>] [--force]
//
// --write fills docs/figma.json (file, pages, tier, styleGuide) and removes the
// _template line. It refuses a filled figma.json (no _template marker, or pages
// already listed) without --force. tier comes from --tier, else figma.json, else
// the build plan; styleGuide from --style-guide, else figma.json. Frames in the
// unmatched list are mapped by hand afterwards.

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs, c, ok, info, warn, fail } from './lib/args.mjs';
import { FILE_KEY, isNodeId, rawMetaPath, readFigmaJson, readJson, toNodeId } from './lib/figma-store.mjs';
import { frameLink, mapFrames, readPageList, savedCanvases } from './lib/figma-map.mjs';
import { readBuildPlan } from './lib/docs.mjs';
import { validateFile } from './lib/validate.mjs';

const root = process.cwd();
const FIGMA_JSON = 'docs/figma.json';
const args = parseArgs(process.argv.slice(2));

// ── Inputs ───────────────────────────────────────────────────────────────────
const pageList = readPageList(root);
let canvases = savedCanvases(root);
if (typeof args.canvas === 'string') {
	if (!isNodeId(args.canvas)) fail(`--canvas takes a node id (e.g. 65:29), not "${args.canvas}".`);
	const want = toNodeId(args.canvas);
	canvases = canvases.filter((cv) => cv.node === want);
	if (canvases.length === 0) fail(`Canvas ${want} is not in the store. Save it: get_metadata ${want}, then npm run figma-save.`);
}
if (canvases.length === 0) {
	fail('No saved canvas in docs/figma-cache/raw/. Save the page list (get_metadata with no node) and the canvas that holds the web frames first (runbook A5.1).');
}
for (const cv of canvases) if (!cv.complete) warn(`${cv.rel}: saved as incomplete. Frames missing from it can't be mapped.`);

const plan = readBuildPlan(path.join(root, 'docs'));
const { pages, unmatched, planMissing } = mapFrames(canvases, plan.pages);

// ── Print ────────────────────────────────────────────────────────────────────
const label = (f) => `"${f.name}" ${c.dim(f.node)}`;
const RULE = { exact: '', loose: c.yellow('  (loose suffix: design-check flags a rename)'), 'no-suffix': c.yellow('  (no suffix, paired by its Mobile frame: design-check flags a rename)') };

console.log(c.bold('\nFigma pages (saved page list)'));
if (pageList.length === 0) info(`raw/${FILE_KEY}.txt not saved: the page list is optional here, but A5.1 saves it.`);
const saved = new Set(canvases.map((cv) => cv.node));
for (const p of pageList) console.log(`  ${saved.has(p.node) ? c.green('✓') : c.dim('–')} "${p.name}" ${c.dim(p.node)}${saved.has(p.node) ? '' : c.dim('  not saved')}`);
for (const cv of canvases.filter((cv) => !pageList.some((p) => p.node === cv.node))) console.log(`  ${c.green('✓')} "${cv.name}" ${c.dim(cv.node)}`);

console.log(c.bold('\nProposed pages'));
if (pages.length === 0) info('none: no frame pair the rules can match.');
for (const p of pages) {
	console.log(`  ${c.bold(p.key)}`);
	console.log(`    desktop  ${label(p.desktop)}${RULE[p.desktop.rule]}`);
	console.log(`    mobile   ${p.mobile ? `${label(p.mobile)}${RULE[p.mobile.rule]}` : c.yellow('none')}`);
}

console.log(c.bold('\nUnmatched (map by hand, or ask Alyssa to rename)'));
if (unmatched.length === 0) info('none');
for (const u of unmatched) console.log(`  ${c.yellow('?')} ${label(u)}  ${c.dim(`on "${u.canvas.name}": ${u.reason}`)}`);

if (plan.pages.length) {
	console.log(c.bold('\nBuild plan pages'));
	console.log(`  ${plan.pages.join(', ')}`);
	if (planMissing.length) console.log(`  ${c.yellow('no frames matched:')} ${planMissing.join(', ')}`);
} else console.log(c.dim("\nThe build plan lists no pages yet: keys come from the frame names only."));

if (!args.write) {
	console.log(c.dim('\nNothing written. After Jordan confirms: npm run figma-map -- --write'));
	process.exit(0);
}

// ── Write ────────────────────────────────────────────────────────────────────
const current = readFigmaJson(root);
const filled = current && (typeof current._template !== 'string' || Object.keys(current.pages || {}).length > 0);
if (filled && !args.force) fail(`${FIGMA_JSON} is already filled in. Nothing written. Pass --force to replace its pages.`);
if (pages.length === 0) fail('No pages to write.');

const fileLink = current?.file || linkBase(readJson(root, rawMetaPath(FILE_KEY))?.link) || linkBase(canvases[0].link);
if (!fileLink) fail(`No file link: ${FIGMA_JSON} has none and the store's meta files carry none.`);
const tier = typeof args.tier === 'string' ? args.tier.toLowerCase() : current?.tier || plan.tier;
if (!tier) fail('No design tier: pass --tier essentials (or full), or set it in the build plan (A0).');
let styleGuide = current?.styleGuide || null;
if (typeof args['style-guide'] === 'string') {
	const sg = args['style-guide'];
	styleGuide = isNodeId(sg) ? frameLink(fileLink, toNodeId(sg)) : sg;
}
if (!styleGuide) fail('No style guide link: pass --style-guide <link | node id> (the style guide frame).');

const out = {
	$schema: './schemas/figma.schema.json',
	schemaVersion: 1,
	file: fileLink,
	styleGuide,
	tier,
	pages: Object.fromEntries(
		pages.map((p) => [p.key, { desktop: frameLink(fileLink, p.desktop.node), ...(p.mobile ? { mobile: frameLink(fileLink, p.mobile.node) } : {}) }]),
	),
	shared: current?.shared || {},
};

const file = path.join(root, FIGMA_JSON);
const before = readFileSync(file, 'utf8');
writeFileSync(file, `${JSON.stringify(out, null, '\t')}\n`);
const check = validateFile(root, FIGMA_JSON, 'figma.schema.json');
if (!check.ok) {
	writeFileSync(file, before);
	fail(`The result fails figma.schema.json, so ${FIGMA_JSON} is unchanged: ${check.errors.map((e) => `${e.path} ${e.message}`).join('; ')}`);
}
ok(`${FIGMA_JSON}  ${pages.length} page${pages.length === 1 ? '' : 's'}, tier ${tier}`);
if (unmatched.length) info(`${unmatched.length} unmatched frame${unmatched.length === 1 ? '' : 's'}: add any that are pages by hand. Then npm run design-check.`);

function linkBase(link) {
	return typeof link === 'string' ? link.split(/[?#]/)[0] : null;
}
