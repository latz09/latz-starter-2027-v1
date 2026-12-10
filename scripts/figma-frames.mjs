// scripts/figma-frames.mjs
// Reading view of saved get_metadata results (spec 16 B3): exact, not a summary.
// Reads docs/figma-cache/raw/<key>.xml (never Figma) and writes
// docs/figma-cache/frames/<key>.md by fixed rules, no judgment:
//
//   - every node on its own line: type, node id, name verbatim, size and
//     position exactly as written, and any other attribute verbatim; nesting by indent
//   - left out: only vector path data (attributes in PATH_ATTRS), counted in the header
//   - a childless node whose own raw entry is in the store (a symbol read on its
//     own) is expanded from it, recursively, and the view names the file it used
//   - a subtree with children that repeats (identical apart from node ids and its
//     own position) is written in full once; each later copy is one line naming
//     the first, and the Repeats list records how many times it occurs
//   - flags: empty containers (no children in the saved data) and symbols /
//     instances whose children aren't in the store: take a screenshot or read
//     them, never guess
//   - every text layer's name verbatim, in document order (get_metadata gives a
//     text layer's name, not its content: read get_design_context for copy)
//   - any text the tool put around the XML, verbatim
// Rerunnable at any time; the same raw file always gives the same view.
//
//   npm run figma-frames                     every raw/*.xml in the store
//   npm run figma-frames -- <node | page>... those nodes, or every node a figma.json page names

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs, ok, info, warn, fail } from './lib/args.mjs';
import { writeGenerated } from './lib/render.mjs';
import { parseMetadata } from './lib/figma-xml.mjs';
import { RAW, framesPath, isNodeId, nodeFileKey, pageNodes, rawMetaPath, rawPath, readJson } from './lib/figma-store.mjs';

const PATH_ATTRS = new Set(['d', 'path', 'paths', 'fillGeometry', 'strokeGeometry', 'vectorPaths', 'vectorNetwork']);
const LEAF_TYPES = new Set([
	'text',
	'rectangle',
	'rounded-rectangle',
	'ellipse',
	'vector',
	'line',
	'star',
	'polygon',
	'regular-polygon',
	'boolean-operation',
	'slice',
]);
const INSTANCE_TYPES = new Set(['symbol', 'instance', 'component', 'component-set']);
const POSITION = ['x', 'y'];
const SIZE = ['width', 'height'];
const SHOWN = new Set(['id', 'name', ...POSITION, ...SIZE]);

const root = process.cwd();
const args = parseArgs(process.argv.slice(2));

// ── Which raw files ──────────────────────────────────────────────────────────
let keys;
if (args._.length === 0) {
	const dir = path.join(root, RAW);
	keys = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.xml')).map((f) => f.slice(0, -4)).sort() : [];
	if (keys.length === 0) {
		info(`Nothing in ${RAW}/ yet. Save a get_metadata result first (npm run figma-save).`);
		process.exit(0);
	}
} else {
	keys = [];
	for (const arg of args._) {
		if (isNodeId(arg)) keys.push(nodeFileKey(arg));
		else {
			const page = pageNodes(root, arg);
			if (!page) fail(`"${arg}" is neither a node id nor a page key in docs/figma.json.`);
			keys.push(...page.nodes.map(nodeFileKey).filter((k) => existsSync(path.join(root, rawPath(k)))));
		}
	}
	keys = [...new Set(keys)];
}

let failed = false;
for (const key of keys) {
	if (!existsSync(path.join(root, rawPath(key)))) {
		warn(`${rawPath(key)}: not in the store. Read it (get_metadata) and save it with npm run figma-save.`);
		failed = true;
		continue;
	}
	const result = renderOne(key);
	ok(`${framesPath(key)}  ${result.lines} nodes, ${result.flags} flagged, ${result.repeats} repeated`);
	if (!result.complete) warn(`${key}: incomplete result. Read this page per section frame instead.`);
}
if (failed) process.exit(1);

// ── One view ─────────────────────────────────────────────────────────────────
function renderOne(key) {
	const rel = rawPath(key);
	const meta = readJson(root, rawMetaPath(key));
	const parsed = parseMetadata(readFileSync(path.join(root, rel), 'utf8'));
	const used = [];
	let pathAttrs = 0;

	// Expand childless nodes from their own raw entries (cycle-safe).
	const expand = (node, seen) => {
		const id = node.attrs.id;
		let children = node.children;
		let from = null;
		if (children.length === 0 && id && isNodeId(id) && !seen.has(id)) {
			const k = nodeFileKey(id);
			const ownRaw = rawPath(k);
			if (k !== key && existsSync(path.join(root, ownRaw))) {
				const sub = parseMetadata(readFileSync(path.join(root, ownRaw), 'utf8'));
				if (sub.root?.attrs.id === id) {
					children = sub.root.children;
					from = ownRaw;
					if (!used.includes(ownRaw)) used.push(ownRaw);
				}
			}
		}
		const next = new Set(seen).add(id);
		const attrs = {};
		for (const [k, v] of Object.entries(node.attrs)) {
			if (PATH_ATTRS.has(k)) pathAttrs++;
			else attrs[k] = v;
		}
		const out = { type: node.type, attrs, from, children: children.map((c) => expand(c, next)) };
		// shape: identical apart from node ids and this node's position.
		const own = Object.entries(attrs).filter(([k]) => k !== 'id' && !POSITION.includes(k));
		out.shape = hash(JSON.stringify([out.type, own, out.children.map((c) => c.full)]));
		out.full = hash(JSON.stringify([out.shape, POSITION.map((p) => attrs[p] ?? null)]));
		return out;
	};
	const tree = parsed.root ? expand(parsed.root, new Set()) : null;

	// Tally repeating shapes (subtrees with children only).
	const tally = new Map();
	const walk = (n) => {
		if (n.children.length) tally.set(n.shape, (tally.get(n.shape) || 0) + 1);
		n.children.forEach(walk);
	};
	if (tree) walk(tree);

	const lines = [];
	const texts = [];
	const empty = [];
	const unexpanded = [];
	const firstOf = new Map(); // shape -> { node, copies: [] }

	const line = (n) => {
		const a = n.attrs;
		const size = SIZE.every((s) => s in a) ? ` ${a.width}×${a.height}` : '';
		const pos = POSITION.every((p) => p in a) ? ` at ${a.x}, ${a.y}` : '';
		const extra = Object.entries(a)
			.filter(([k]) => !SHOWN.has(k))
			.map(([k, v]) => ` ${k}="${v}"`)
			.join('');
		return `${n.type} \`${a.id ?? '?'}\` "${a.name ?? ''}"${size}${pos}${extra}`;
	};

	const render = (n, depth) => {
		const pad = '  '.repeat(depth);
		const repeat = n.children.length && tally.get(n.shape) > 1;
		if (repeat && firstOf.has(n.shape)) {
			const first = firstOf.get(n.shape);
			first.copies.push(n.attrs.id);
			lines.push(`${pad}- ${line(n)}: same as \`${first.node.attrs.id}\`, children not repeated`);
			return;
		}
		if (repeat) firstOf.set(n.shape, { node: n, copies: [] });
		let note = '';
		if (n.from) note = ` (children from ${n.from})`;
		else if (n.children.length === 0 && INSTANCE_TYPES.has(n.type)) {
			note = ' ⚑ children not in the saved data';
			unexpanded.push(n);
		} else if (n.children.length === 0 && !LEAF_TYPES.has(n.type)) {
			note = ' ⚑ empty: no children in the saved data';
			empty.push(n);
		}
		lines.push(`${pad}- ${line(n)}${note}`);
		if (n.type === 'text') texts.push(n);
		n.children.forEach((c) => render(c, depth + 1));
	};
	if (tree) render(tree, 0);

	const repeats = [...firstOf.values()].filter((r) => r.copies.length);
	const complete = parsed.closed && meta?.complete !== false;
	const ref = (n) => `\`${n.attrs.id}\` "${n.attrs.name ?? ''}"`;

	const out = [];
	out.push(`# Figma ${tree ? `${tree.type} \`${tree.attrs.id}\` "${tree.attrs.name ?? ''}"` : rel}`, '');
	out.push(`- Source: \`${rel}\` (${meta?.tool ?? 'get_metadata'}, read ${meta?.readAt ?? 'unknown: no meta.json'})`);
	if (meta?.link) out.push(`- Link: ${meta.link}`);
	out.push(`- Complete: ${complete ? 'yes' : '**no**'}${parsed.closed ? '' : ` (the XML stops: ${parsed.error})`}${meta?.complete === false ? ' (saved as incomplete)' : ''}`);
	if (!complete) out.push('- **Cut result: read this page per section frame instead; never treat this view as the whole page.**');
	out.push(`- Expanded from the store: ${used.length ? used.map((u) => `\`${u}\``).join(', ') : 'none'}`);
	out.push(`- Vector path data left out: ${pathAttrs} attribute${pathAttrs === 1 ? '' : 's'}`);
	out.push('', '## Flags', '');
	out.push('Never guess what these hold: take a screenshot of them, or read them (get_metadata / get_design_context) and save the result.', '');
	out.push(`- Empty (no children in the saved data): ${empty.length ? empty.map(ref).join(', ') : 'none'}`);
	out.push(`- Children not in the saved data (symbols / instances): ${unexpanded.length ? unexpanded.map(ref).join(', ') : 'none'}`);
	out.push('', '## Repeats', '');
	if (repeats.length === 0) out.push('None.');
	for (const r of repeats) {
		out.push(`- ${ref(r.node)} occurs ${r.copies.length + 1} times; copies: ${r.copies.map((c) => `\`${c}\``).join(', ')}`);
	}
	out.push('', '## Tree', '', ...lines);
	out.push('', '## Text layers (names, document order)', '');
	out.push(
		"get_metadata gives a text layer's name, which is usually but not always its copy. Copy for the build comes from get_design_context. A repeated subtree's text is listed once, under its first copy.",
		'',
	);
	if (texts.length === 0) out.push('None.');
	for (const t of texts) out.push(`- \`${t.attrs.id}\` ${t.attrs.name ?? ''}`);
	if (parsed.before.trim() || parsed.after.trim()) {
		out.push('', '## Outside the XML (verbatim)', '');
		if (parsed.before.trim()) out.push('Before:', '', '````text', parsed.before.replace(/\s+$/, ''), '````', '');
		if (parsed.after.trim()) out.push('After:', '', '````text', parsed.after.replace(/^\s+|\s+$/g, ''), '````');
	}

	writeGenerated(root, framesPath(key), out.join('\n'), {
		source: rel,
		command: `npm run figma-frames -- ${tree?.attrs.id ?? key}`,
		change: 'never edit the raw file either: npm run figma-refresh, read Figma again, save, rerun',
	});
	return { lines: lines.length, flags: empty.length + unexpanded.length, repeats: repeats.length, complete };
}

function hash(s) {
	return createHash('sha1').update(s).digest('hex');
}
