// scripts/lib/figma-store.mjs
// The Figma store (spec 16 B3, B19): where saved Figma MCP results live, and the
// one place a node id becomes a file name. Used by figma-save, figma-frames and
// figma-refresh. Rules: docs/conventions/figma-store.md.
//
//   docs/figma-cache/raw/<key>.xml          get_metadata, as received
//   docs/figma-cache/raw/<key>.meta.json    its meta (tool, link, readAt, complete)
//   docs/figma-cache/raw/file.txt           get_metadata with no node (the page list)
//   docs/figma-cache/<key>/                 get_design_context: NN.txt blocks, meta.json;
//                                           screenshot.png from get_screenshot
//   docs/figma-cache/frames/<key>.md        reading view, made by npm run figma-frames

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pageFileKey } from './names.mjs';
import { nodeIdFromLink, pageParts } from './figma.mjs';

export const STORE = 'docs/figma-cache';
export const RAW = `${STORE}/raw`;
export const FRAMES = `${STORE}/frames`;

// The store name for a get_metadata call with no node (the file's page list).
export const FILE_KEY = 'file';

// Figma MCP asset URLs (figma-asset, figma-save get_screenshot). Host and path
// taken from real results: get_design_context (Dec 9, 2026) and get_screenshot
// (Dec 10, 2026): https://www.figma.com/api/mcp/asset/<id>...
export const ASSET_HOST = 'www.figma.com';
export const ASSET_PATH_PREFIX = '/api/mcp/asset/';
export function isFigmaAssetUrl(u) {
	let url;
	try {
		url = u instanceof URL ? u : new URL(String(u));
	} catch {
		return false;
	}
	return url.protocol === 'https:' && url.hostname === ASSET_HOST && url.pathname.startsWith(ASSET_PATH_PREFIX);
}

// The screenshot get_screenshot saves next to a node's get_design_context blocks.
export const screenshotPath = (key) => `${STORE}/${key}/screenshot.png`;

// A node id as the MCP returns it: 12:34, a canvas 0:1, an instance child
// I12:34;5:6 (T-prefixed ids too). The MCP also accepts 12-34.
const NODE_RE = /^([IT]?)(\d+[:-]\d+(?:;\d+[:-]\d+)*)$/;

export const isNodeId = (s) => NODE_RE.test(String(s));

// Node id -> file name, lowercase-hyphen (also the meta.json id):
//   12:34 -> 12-34   0:1 -> 0-1   I12:34;5:6 -> i12-34-5-6
// Reversible: every segment is a pair of numbers.
export function nodeFileKey(node) {
	const m = String(node).match(NODE_RE);
	if (!m) throw new Error(`not a Figma node id: ${node}`);
	return `${m[1].toLowerCase()}${m[2].replace(/[:;]/g, '-')}`;
}

// File name -> node id: i12-34-5-6 -> I12:34;5:6. null when it isn't one.
export function nodeFromFileKey(key) {
	const m = String(key).match(/^([it]?)(\d+(?:-\d+)*)$/);
	if (!m) return null;
	const nums = m[2].split('-');
	if (nums.length % 2) return null;
	const pairs = [];
	for (let i = 0; i < nums.length; i += 2) pairs.push(`${nums[i]}:${nums[i + 1]}`);
	return `${m[1].toUpperCase()}${pairs.join(';')}`;
}

// Normalise 12-34 (URL form) to 12:34 (MCP form).
export const toNodeId = (s) => nodeFromFileKey(nodeFileKey(s));

export const rawPath = (key) => `${RAW}/${key}.${key === FILE_KEY ? 'txt' : 'xml'}`;
export const rawMetaPath = (key) => `${RAW}/${key}.meta.json`;
export const contextDir = (key) => `${STORE}/${key}`;
export const framesPath = (key) => `${FRAMES}/${key}.md`;
// get_variable_defs (Full tier, /theme): the variables as received.
export const VARS = `${STORE}/vars`;
export const varsPath = (key) => `${VARS}/${key}.txt`;
export const varsMetaPath = (key) => `${VARS}/${key}.meta.json`;

export function readJson(root, rel) {
	const file = path.join(root, rel);
	return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}

// docs/figma.json, or null.
export const readFigmaJson = (root) => readJson(root, 'docs/figma.json');

// A page key from figma.json (as written, blog/[slug], or its file form blog-slug)
// -> { key, nodes } with every node the page names: desktop, mobile, and each
// section's node and mobileNode. null when no page matches.
export function pageNodes(root, arg) {
	const pages = readFigmaJson(root)?.pages || {};
	const key = Object.keys(pages).find((k) => k === arg || pageFileKey(k) === arg);
	if (!key) return null;
	const parts = pageParts(pages[key]);
	const nodes = [nodeIdFromLink(parts.desktop), nodeIdFromLink(parts.mobile)];
	for (const s of parts.sections) nodes.push(s.node, s.mobileNode);
	return { key, nodes: [...new Set(nodes.filter(Boolean))] };
}

// The file link from figma.json, or null (the starter's template has none).
export const figmaFileLink = (root) => {
	const file = readFigmaJson(root)?.file;
	return typeof file === 'string' ? file : null;
};
