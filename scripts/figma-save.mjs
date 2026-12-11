// scripts/figma-save.mjs
// Saves one Figma MCP result into the store exactly as received (spec 16 B3,
// B19; docs/conventions/figma-store.md). Copies, never rewrites, and writes the
// entry's meta.json so nobody types it by hand.
//
//   npm run figma-save -- <tool> <node | file> <source>... [--link <url>] [--inline] [--incomplete] [--note <text>]
//
//   get_metadata 65:89 <source>         -> raw/65-89.xml + raw/65-89.meta.json
//   get_metadata file <source>          -> raw/file.txt (the page list, no node)
//   get_design_context 12:34 <src>...   -> 12-34/01.txt, 02.txt, ..., screenshot.png, meta.json
//   get_variable_defs 87:594 <source>   -> vars/87-594.txt + vars/87-594.meta.json (Full tier, /theme)
//   get_screenshot 12:34 <source>       -> 12-34/screenshot.png, added to 12-34/meta.json
//
// get_design_context is always called with excludeScreenshot (an inline image
// makes Claude Code cut the result instead of writing it to a file); the
// screenshot is a separate get_screenshot call, saved right after it (the URL
// is short-lived). Fixed rule: block 1 of the result file is JSON, its
// image_url is the URL; it must be https://www.figma.com/api/mcp/asset/... and
// every redirect is checked the same way; the download must start with the PNG
// signature (a content-type other than image/png only warns). The node's
// get_design_context entry must be saved first.
//
// A source is either a file Claude Code wrote the result to (a JSON array of
// { type, text } blocks: unwrapped by a fixed rule, see below; a result of one
// text block is written as the bare text, accepted only under Claude Code's own
// name mcp-figma-<tool>-<id>.txt) or a file holding
// one verbatim Write of an inline result (--inline: retired in 1.8.0, kept only
// for entries saved that way before; a PNG is always taken as a file Claude Code
// wrote). Fixed rules, no judgment:
//   - get_metadata: one source; its text blocks are joined with nothing between
//     (how Claude Code shows them inline). Refused as complete when the XML root
//     never closes (a cut result): save it with --incomplete instead.
//   - get_design_context: each text block or text source -> NN.txt in order;
//     an image source or base64 image block -> screenshot.png (screenshot-2.png...).
//   - get_variable_defs: one source; text blocks joined with nothing between.
// --link defaults to the file link in docs/figma.json + ?node-id=. Overwrites an
// existing entry only with --force (refresh first: npm run figma-refresh).

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs, ok, info, warn, fail } from './lib/args.mjs';
import {
	ASSET_HOST,
	ASSET_PATH_PREFIX,
	FILE_KEY,
	contextDir,
	figmaFileLink,
	isFigmaAssetUrl,
	isNodeId,
	nodeFileKey,
	rawMetaPath,
	rawPath,
	screenshotPath,
	toNodeId,
	varsMetaPath,
	varsPath,
} from './lib/figma-store.mjs';
import { validateFile } from './lib/validate.mjs';
import { parseMetadata } from './lib/figma-xml.mjs';
import { copyPath } from './lib/figma-copy.mjs';

const TOOLS = ['get_metadata', 'get_design_context', 'get_variable_defs', 'get_screenshot'];
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_REDIRECTS = 5;
const root = process.cwd();
const args = parseArgs(process.argv.slice(2));
const [tool, nodeArg, ...sources] = args._;

if (!TOOLS.includes(tool) || !nodeArg || sources.length === 0) {
	fail(
		'Usage: npm run figma-save -- <get_metadata | get_design_context | get_variable_defs | get_screenshot> <node | file> <source>... [--link <url>] [--inline] [--incomplete] [--note <text>] [--force]',
	);
}

const isFile = nodeArg === FILE_KEY;
if (isFile && tool !== 'get_metadata') fail('"file" (the page list) is only for get_metadata with no node.');
if (!isFile && !isNodeId(nodeArg)) fail(`Not a Figma node id: ${nodeArg} (e.g. 12:34, I12:34;5:6)`);
const node = isFile ? null : toNodeId(nodeArg);
const key = isFile ? FILE_KEY : nodeFileKey(node);

// ── get_screenshot: download the PNG into the node's design-context entry ────
async function saveScreenshot() {
	if (sources.length !== 1) fail('get_screenshot takes one source.');
	if (args.inline) fail('get_screenshot is saved only from the file Claude Code wrote (never --inline): the URL is taken out by a fixed rule.');
	const [src] = sources;
	if (!existsSync(src)) fail(`Source not found: ${src}`);

	// Fixed rule: block 1 is text holding JSON; its image_url is the URL.
	let parsed;
	try {
		parsed = JSON.parse(readFileSync(src, 'utf8'));
	} catch {
		fail(`${src} is not a Claude Code result file (a JSON array of { type, text }).`);
	}
	const first = Array.isArray(parsed) ? parsed[0] : null;
	if (first?.type !== 'text' || typeof first.text !== 'string') fail(`${src}: block 1 is not text. Nothing saved.`);
	let shot;
	try {
		shot = JSON.parse(first.text);
	} catch {
		fail(`${src}: block 1 is not JSON. Nothing saved.`);
	}
	const rawUrl = shot?.image_url;
	if (typeof rawUrl !== 'string') fail(`${src}: block 1 has no image_url. Nothing saved.`);
	if (!isFigmaAssetUrl(rawUrl)) fail(`Not a Figma asset URL: only https://${ASSET_HOST}${ASSET_PATH_PREFIX}... is accepted. Nothing saved.`);

	// The node's get_design_context entry must exist; the PNG joins it.
	const metaRel = `${contextDir(key)}/meta.json`;
	const metaFile = path.join(root, metaRel);
	if (!existsSync(metaFile)) {
		fail(`No get_design_context entry for ${node} (${metaRel}). Save it first (called with excludeScreenshot), then call get_screenshot again.`);
	}
	const meta = JSON.parse(readFileSync(metaFile, 'utf8'));
	if (meta.tool !== 'get_design_context') fail(`${metaRel} is not a get_design_context entry. Nothing saved.`);
	const shotRel = screenshotPath(key);
	const shotFile = path.join(root, shotRel);
	if (existsSync(shotFile) && !args.force) fail(`Already in the store: ${shotRel}\n  Refresh first (npm run figma-refresh -- ${nodeArg}) or pass --force.`);

	// Download now (the URL is short-lived). Every redirect hop is checked like the first URL.
	let url = new URL(rawUrl);
	let res;
	for (let hop = 0; ; hop++) {
		try {
			res = await fetch(url, { redirect: 'manual' });
		} catch (err) {
			fail(`Download failed: ${err.message}`);
		}
		if (res.status < 300 || res.status >= 400) break;
		const location = res.headers.get('location');
		if (!location) fail(`Download failed: HTTP ${res.status} with no Location.`);
		if (hop >= MAX_REDIRECTS) fail(`Download failed: more than ${MAX_REDIRECTS} redirects.`);
		url = new URL(location, url);
		if (!isFigmaAssetUrl(url)) fail(`Redirected off the Figma asset host (to ${url.hostname}). Nothing saved.`);
	}
	if (!res.ok) {
		const hint = res.status === 404 || res.status === 403 ? ' The URL has probably expired: call get_screenshot again and save it right away.' : '';
		fail(`Download failed: HTTP ${res.status}.${hint}`);
	}
	const bytes = Buffer.from(await res.arrayBuffer());
	if (bytes.length < PNG_SIGNATURE.length || !bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
		fail('The download is not a PNG (no PNG signature). Nothing saved.');
	}
	const type = res.headers.get('content-type') || 'none';
	if (!type.toLowerCase().startsWith('image/png')) warn(`content-type is ${type}, not image/png (the PNG signature checks out, so it is saved).`);

	writeFileSync(shotFile, bytes);
	const already = meta.files.includes(shotRel);
	const next = {
		...meta,
		savedFrom: already ? meta.savedFrom : [...meta.savedFrom, 'file'],
		files: already ? meta.files : [...meta.files, shotRel],
		screenshot: true,
		screenshotAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
	};
	writeFileSync(metaFile, `${JSON.stringify(next, null, '\t')}\n`);
	const check = validateFile(root, metaRel, 'figma-cache-meta.schema.json');
	if (!check.ok) fail(`${metaRel} fails its schema: ${check.errors.map((e) => `${e.path} ${e.message}`).join('; ')}`);
	ok(`${shotRel}  ${bytes.length.toLocaleString('en-US')} bytes`);
	ok(`${metaRel}  screenshot: true`);
}

if (tool === 'get_screenshot') {
	if (isFile) fail('get_screenshot needs a node.');
	await saveScreenshot();
	process.exit(0);
}

// ── Link ─────────────────────────────────────────────────────────────────────
let link = typeof args.link === 'string' ? args.link : null;
if (!link) {
	const file = figmaFileLink(root);
	if (!file) fail('No --link given and docs/figma.json has no file link yet. Pass --link <figma url>.');
	link = isFile ? file : `${file}${file.includes('?') ? '&' : '?'}node-id=${encodeURIComponent(node.replace(/:/g, '-'))}`;
}
if (!/^https:\/\/(www\.)?figma\.com\/(design|file)\//.test(link)) fail(`Not a Figma file link: ${link}`);

// ── Read the sources ─────────────────────────────────────────────────────────
// Claude Code's file name for a result of this tool: mcp-figma-<tool>-<id>.txt.
const plainResultName = (src) => new RegExp(`^mcp-figma-${tool}-[\\w-]+\\.txt$`).test(path.basename(src));

// Each source -> { blocks: [{ kind: 'text', text } | { kind: 'image', bytes, ext }], from }
function readSource(src) {
	if (!existsSync(src)) fail(`Source not found: ${src}`);
	const buf = readFileSync(src);
	const ext = path.extname(src).toLowerCase();
	if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) return { blocks: [{ kind: 'image', bytes: buf, ext }], from: 'file' };
	const text = buf.toString('utf8');
	if (args.inline) return { blocks: [{ kind: 'text', text }], from: 'inline' };
	let parsed;
	try {
		parsed = JSON.parse(text);
	} catch {
		parsed = null;
	}
	if (!Array.isArray(parsed) || parsed.length === 0) {
		// A single-text-block result: Claude Code writes the text itself, no
		// [{ type, text }] wrapper (get_variable_defs, Dec 10, 2026). Accepted only
		// under Claude Code's own name for this tool's result file.
		if (plainResultName(src)) return { blocks: [{ kind: 'text', text }], from: 'file' };
		fail(`${src} is not a Claude Code result file (a JSON array of { type, text }, or a mcp-figma-${tool}-*.txt plain-text result). Inline results are not saved: read a smaller node (docs/conventions/figma-store.md).`);
	}
	const blocks = parsed.map((b, i) => {
		if (b?.type === 'text' && typeof b.text === 'string') return { kind: 'text', text: b.text };
		if (b?.type === 'image' && typeof b.data === 'string') {
			const sub = String(b.mimeType || 'image/png').split('/')[1] || 'png';
			return { kind: 'image', bytes: Buffer.from(b.data, 'base64'), ext: `.${sub === 'jpeg' ? 'jpg' : sub}` };
		}
		return fail(`${src}: block ${i + 1} has type "${b?.type}", which figma-save doesn't know. Nothing saved.`);
	});
	return { blocks, from: 'file' };
}

const read = sources.map(readSource);
const savedFrom = read.map((r) => r.from);
const blocks = read.flatMap((r) => r.blocks);

// ── Where it goes ────────────────────────────────────────────────────────────
const outputs = []; // [{ rel, data }]
let complete = !args.incomplete;

if (tool === 'get_metadata') {
	if (sources.length !== 1) fail('get_metadata takes one source.');
	if (blocks.some((b) => b.kind !== 'text')) fail('get_metadata returned an image? Nothing saved.');
	const text = blocks.map((b) => b.text).join('');
	if (!isFile && complete && !parseMetadata(text).closed) {
		fail('The XML root never closes: the result looks cut. Save it with --incomplete and read the page per section frame instead.');
	}
	outputs.push({ rel: rawPath(key), data: text });
} else if (tool === 'get_variable_defs') {
	if (sources.length !== 1) fail('get_variable_defs takes one source.');
	if (blocks.some((b) => b.kind !== 'text')) fail('get_variable_defs returned an image? Nothing saved.');
	outputs.push({ rel: varsPath(key), data: blocks.map((b) => b.text).join('') });
} else {
	let n = 0;
	let shots = 0;
	for (const b of blocks) {
		if (b.kind === 'text') outputs.push({ rel: `${contextDir(key)}/${String(++n).padStart(2, '0')}.txt`, data: b.text });
		else outputs.push({ rel: `${contextDir(key)}/screenshot${++shots > 1 ? `-${shots}` : ''}${b.ext}`, data: b.bytes });
	}
}
const metaRel = { get_metadata: rawMetaPath(key), get_variable_defs: varsMetaPath(key) }[tool] || `${contextDir(key)}/meta.json`;

const existing = [...outputs.map((o) => o.rel), metaRel].filter((rel) => existsSync(path.join(root, rel)));
if (existing.length && !args.force) {
	fail(`Already in the store: ${existing.join(', ')}\n  Refresh first (npm run figma-refresh -- ${nodeArg}) or pass --force.`);
}

// ── Write ────────────────────────────────────────────────────────────────────
const meta = {
	schemaVersion: 1,
	id: key,
	tool,
	node,
	link,
	readAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
	complete,
	savedFrom,
	files: outputs.map((o) => o.rel),
	...(typeof args.note === 'string' ? { note: args.note } : {}),
};

// New design-context blocks make the old copy index stale (B6): remove it.
if (tool === 'get_design_context' && existsSync(path.join(root, copyPath(key)))) {
	rmSync(path.join(root, copyPath(key)));
	warn(`removed ${copyPath(key)} (made from the old blocks): rerun npm run figma-copy -- ${node}`);
}

for (const o of outputs) {
	const file = path.join(root, o.rel);
	mkdirSync(path.dirname(file), { recursive: true });
	writeFileSync(file, o.data);
	ok(`${o.rel}  ${Buffer.byteLength(o.data).toLocaleString('en-US')} bytes`);
}
writeFileSync(path.join(root, metaRel), `${JSON.stringify(meta, null, '\t')}\n`);
const check = validateFile(root, metaRel, 'figma-cache-meta.schema.json');
if (!check.ok) fail(`${metaRel} fails its schema: ${check.errors.map((e) => `${e.path} ${e.message}`).join('; ')}`);
ok(`${metaRel}  complete: ${complete}`);
if (!complete) info('Not complete: read this page per section frame instead (docs/conventions/figma-store.md).');
if (tool === 'get_metadata' && !isFile) info(`Reading view: npm run figma-frames -- ${node}`);
