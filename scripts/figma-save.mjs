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
//
// A source is either a file Claude Code wrote the result to (a JSON array of
// { type, text } blocks: unwrapped by a fixed rule, see below) or a file holding
// one verbatim Write of an inline result (pass --inline; a PNG is always taken as
// a file Claude Code wrote). Fixed rules, no judgment:
//   - get_metadata: one source; its text blocks are joined with nothing between
//     (how Claude Code shows them inline). Refused as complete when the XML root
//     never closes (a cut result): save it with --incomplete instead.
//   - get_design_context: each text block or text source -> NN.txt in order;
//     an image source or base64 image block -> screenshot.png (screenshot-2.png...).
//   - get_variable_defs: one source; text blocks joined with nothing between.
// --link defaults to the file link in docs/figma.json + ?node-id=. Overwrites an
// existing entry only with --force (refresh first: npm run figma-refresh).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs, ok, info, fail } from './lib/args.mjs';
import { FILE_KEY, contextDir, figmaFileLink, isNodeId, nodeFileKey, rawMetaPath, rawPath, toNodeId, varsMetaPath, varsPath } from './lib/figma-store.mjs';
import { validateFile } from './lib/validate.mjs';
import { parseMetadata } from './lib/figma-xml.mjs';

const TOOLS = ['get_metadata', 'get_design_context', 'get_variable_defs'];
const root = process.cwd();
const args = parseArgs(process.argv.slice(2));
const [tool, nodeArg, ...sources] = args._;

if (!TOOLS.includes(tool) || !nodeArg || sources.length === 0) {
	fail(
		'Usage: npm run figma-save -- <get_metadata | get_design_context | get_variable_defs> <node | file> <source>... [--link <url>] [--inline] [--incomplete] [--note <text>] [--force]',
	);
}

const isFile = nodeArg === FILE_KEY;
if (isFile && tool !== 'get_metadata') fail('"file" (the page list) is only for get_metadata with no node.');
if (!isFile && !isNodeId(nodeArg)) fail(`Not a Figma node id: ${nodeArg} (e.g. 12:34, I12:34;5:6)`);
const node = isFile ? null : toNodeId(nodeArg);
const key = isFile ? FILE_KEY : nodeFileKey(node);

// ── Link ─────────────────────────────────────────────────────────────────────
let link = typeof args.link === 'string' ? args.link : null;
if (!link) {
	const file = figmaFileLink(root);
	if (!file) fail('No --link given and docs/figma.json has no file link yet. Pass --link <figma url>.');
	link = isFile ? file : `${file}${file.includes('?') ? '&' : '?'}node-id=${encodeURIComponent(node.replace(/:/g, '-'))}`;
}
if (!/^https:\/\/(www\.)?figma\.com\/(design|file)\//.test(link)) fail(`Not a Figma file link: ${link}`);

// ── Read the sources ─────────────────────────────────────────────────────────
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
		fail(`${src} is not a Claude Code result file (a JSON array of { type, text }). For an inline result saved with Write, pass --inline.`);
	}
	if (!Array.isArray(parsed) || parsed.length === 0) fail(`${src}: expected a JSON array of result blocks.`);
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
