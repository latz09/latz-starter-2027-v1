// scripts/figma-copy.mjs
// Copy from saved get_design_context entries (spec 16 B6): the text strings of
// each section, verbatim, in document order, each with a stable id, written to
// docs/figma-cache/<node>/copy.json by the fixed rules in scripts/lib/figma-copy.mjs.
// Reads the store only, never Figma. schema-plan.json refers to these ids; it
// never retypes the text.
//
//   npm run figma-copy                      every design-context entry in the store
//   npm run figma-copy -- <node | page>...  those nodes, or every node a figma.json page names
//
// Rerunnable: the same blocks always give the same file, byte for byte.
// figma-refresh removes copy.json with the rest of the node's folder.

import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs, ok, info, warn, fail } from './lib/args.mjs';
import { STORE, isNodeId, nodeFileKey, nodeFromFileKey, pageNodes, readJson, toNodeId } from './lib/figma-store.mjs';
import { buildCopy, copyPath } from './lib/figma-copy.mjs';
import { validateFile } from './lib/validate.mjs';

const root = process.cwd();
const args = parseArgs(process.argv.slice(2));

// ── Which nodes ──────────────────────────────────────────────────────────────
const hasContext = (key) => readJson(root, `${STORE}/${key}/meta.json`)?.tool === 'get_design_context';
let nodes = [];
const asked = new Set(); // nodes named directly: missing one is an error
if (args._.length === 0) {
	const dir = path.join(root, STORE);
	const keys = existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && hasContext(d.name)).map((d) => d.name).sort() : [];
	nodes = keys.map(nodeFromFileKey).filter(Boolean);
	if (nodes.length === 0) {
		info(`No get_design_context entries in ${STORE}/ yet. Save one first (npm run figma-save).`);
		process.exit(0);
	}
} else {
	for (const arg of args._) {
		if (isNodeId(arg)) {
			nodes.push(toNodeId(arg));
			asked.add(toNodeId(arg));
		} else {
			const page = pageNodes(root, arg);
			if (!page) fail(`"${arg}" is neither a node id nor a page key in docs/figma.json.`);
			info(`${page.key}: ${page.nodes.join(', ')}`);
			nodes.push(...page.nodes);
		}
	}
	nodes = [...new Set(nodes)];
}

// ── Extract ──────────────────────────────────────────────────────────────────
const show = (t) => JSON.stringify(t.length > 60 ? `${t.slice(0, 60)}…` : t);
let failed = false;
for (const node of nodes) {
	const key = nodeFileKey(node);
	if (!hasContext(key)) {
		// A page's desktop / mobile frame usually has metadata only: say so, don't fail.
		const msg = `${node}: no get_design_context entry. Call it (excludeScreenshot) and save it with npm run figma-save -- get_design_context ${node} <file>.`;
		if (asked.has(node)) {
			warn(msg);
			failed = true;
		} else info(msg);
		continue;
	}
	const command = `npm run figma-copy -- ${node}`;
	let copy;
	try {
		copy = buildCopy(root, node, command);
	} catch (error) {
		warn(error.message);
		failed = true;
		continue;
	}
	const rel = copyPath(key);
	writeFileSync(path.join(root, rel), `${JSON.stringify(copy, null, '\t')}\n`);
	const check = validateFile(root, rel, 'figma-copy.schema.json');
	if (!check.ok) {
		warn(`${rel} fails its schema: ${check.errors.map((e) => `${e.path} ${e.message}`).join('; ')}`);
		failed = true;
		continue;
	}
	ok(`${rel}  ${copy.strings.length} string${copy.strings.length === 1 ? '' : 's'}${copy.complete ? '' : '  (entry not complete)'}`);
	for (const s of copy.strings) info(`${s.id}  ${s.kind.padEnd(7)} ${s.layer ?? '-'}  ${show(s.text)}`);
	for (const s of copy.skipped) warn(`skipped ${s.file}:${s.line}  ${s.reason}`);
	if (copy.notCode.length) info(`not code (skipped): ${copy.notCode.map((f) => path.posix.basename(f)).join(', ')}`);
}
if (failed) process.exit(1);
