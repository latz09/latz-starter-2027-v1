// scripts/figma-refresh.mjs
// Deletes store entries so the next read is live (spec 16 B19). Run it when a
// frame in Figma moves from Ready for dev to Changed (runbook A5).
//
//   npm run figma-refresh -- <page key | node | file>... [--dry-run]
//
//   home           every node docs/figma.json names for the page: desktop,
//                  mobile, each section's node and mobileNode
//   blog/[slug]    the key as written, or its file form blog-slug
//   117:1299       one node
//   file           the saved page list (raw/file.txt)
//
// For each node it removes raw/<key>.xml + .meta.json, frames/<key>.md and the
// design-context folder <key>/. Any other reading view that was expanded from a
// removed raw file is removed too (rerun npm run figma-frames to remake it).
// Prints every path it removes; --dry-run prints them and removes nothing.

import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { parseArgs, ok, info, fail } from './lib/args.mjs';
import { FILE_KEY, FRAMES, contextDir, framesPath, isNodeId, nodeFileKey, pageNodes, rawMetaPath, rawPath } from './lib/figma-store.mjs';

const root = process.cwd();
const args = parseArgs(process.argv.slice(2));
const dry = Boolean(args['dry-run']);
if (args._.length === 0) fail('Usage: npm run figma-refresh -- <page key | node | file>... [--dry-run]');

const keys = [];
for (const arg of args._) {
	if (arg === FILE_KEY) keys.push(FILE_KEY);
	else if (isNodeId(arg)) keys.push(nodeFileKey(arg));
	else {
		const page = pageNodes(root, arg);
		if (!page) fail(`"${arg}" is neither a node id nor a page key in docs/figma.json.`);
		if (page.nodes.length === 0) fail(`Page "${page.key}" names no nodes in docs/figma.json.`);
		info(`${page.key}: ${page.nodes.join(', ')}`);
		keys.push(...page.nodes.map(nodeFileKey));
	}
}

const targets = new Set();
const removedRaw = [];
for (const key of new Set(keys)) {
	for (const rel of [rawPath(key), rawMetaPath(key), framesPath(key), contextDir(key)]) {
		if (existsSync(path.join(root, rel))) targets.add(rel);
	}
	if (key !== FILE_KEY && existsSync(path.join(root, rawPath(key)))) removedRaw.push(rawPath(key));
}

// Views that were expanded from a removed raw file name it in their header.
const framesDir = path.join(root, FRAMES);
if (removedRaw.length && existsSync(framesDir)) {
	for (const f of readdirSync(framesDir).filter((n) => n.endsWith('.md'))) {
		const rel = `${FRAMES}/${f}`;
		const text = readFileSync(path.join(root, rel), 'utf8');
		const expanded = text.match(/^- Expanded from the store: (.*)$/m)?.[1] || '';
		if (removedRaw.some((r) => expanded.includes(`\`${r}\``))) targets.add(rel);
	}
}

if (targets.size === 0) {
	info(`Nothing stored for ${args._.join(', ')}.`);
	process.exit(0);
}
for (const rel of [...targets].sort()) {
	if (!dry) rmSync(path.join(root, rel), { recursive: true, force: true });
	ok(`${dry ? 'would remove' : 'removed'} ${rel}`);
}
if (!dry) info('The next read of these nodes goes to Figma. Save it with npm run figma-save, then npm run figma-frames.');
