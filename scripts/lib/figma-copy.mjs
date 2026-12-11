// scripts/lib/figma-copy.mjs
// Copy extraction from a saved get_design_context entry (spec 16 B6, fixes the
// B3 finding: get_metadata has layer names, not copy). Fixed rules, no judgment,
// so the same blocks always give the same strings with the same ids:
//
//   1. Code blocks: every NN.txt of the entry with a `return` followed by a JSX
//      tag (the returned React code). The other blocks (tool notes, which can
//      quote data-node-id, style lists) are skipped and named.
//   2. JSX only: after each `return` keyword (optionally followed by `(`), one
//      JSX element tree is read. Nothing outside it counts as copy.
//   3. Strings, in document order:
//      - text: a JSX text run between tags, by JSX's own rule (each line trimmed,
//        empty lines dropped, lines joined with one space; entities &amp; &lt;
//        &gt; &quot; &apos; &nbsp; &#N; &#xN; decoded)
//      - literal: a child that is only a string literal: {"..."}, {'...'} or a
//        template literal with no ${} ({`...`}), its value with escapes undone
//      - attr: a non-empty alt, placeholder, title or aria-label on any tag
//      - prop: any other string-valued attribute on a component tag (capitalised
//        name), except className, class, style, key, id, src, href, srcSet,
//        role and data-* / aria-*
//      Each is trimmed of surrounding whitespace, nothing else; an empty result
//      is dropped. Any other child expression ({x}, a ${} template) is not copy:
//      it is listed under `skipped` with its line, never guessed.
//   4. Each string carries the nearest enclosing data-node-id (`layer`) and its
//      data-name when present, plus the block file and 1-based line.
//   5. Ids: <node file key>-t01, -t02 ... in that order (two digits, then
//      t100 on: never re-padded, so an id doesn't change with the count).
//
// The full original stays in the NN.txt blocks; copy.json is only an index.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { contextDir, nodeFileKey } from './figma-store.mjs';

export const COPY_FILE = 'copy.json';
export const copyPath = (key) => `${contextDir(key)}/${COPY_FILE}`;

// A copy id: <node file key>-tNN. Returns the node file key, or null.
export function copyIdNodeKey(id) {
	const m = String(id).match(/^(.+)-t(\d{2,})$/);
	return m ? m[1] : null;
}

const ATTR_COPY = new Set(['alt', 'placeholder', 'title', 'aria-label']);
const PROP_SKIP = new Set(['className', 'class', 'style', 'key', 'id', 'src', 'href', 'srcSet', 'role']);

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decodeEntities = (s) =>
	s.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (all, name) => {
		if (name[0] === '#') {
			const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
			return Number.isFinite(code) ? String.fromCodePoint(code) : all;
		}
		return ENTITIES[name] ?? all;
	});

// JSX text rule: lines trimmed (inner edges), empty lines dropped, joined with a space.
function jsxText(raw) {
	const lines = raw.split(/\r?\n/);
	if (lines.length === 1) return raw;
	return lines
		.map((l, i) => {
			let s = l;
			if (i > 0) s = s.replace(/^[ \t]+/, '');
			if (i < lines.length - 1) s = s.replace(/[ \t]+$/, '');
			return s;
		})
		.filter((l) => l !== '')
		.join(' ');
}

// The value of a JS string or plain template literal, or null when it isn't one.
function literalValue(expr) {
	const s = expr.trim();
	if (/^"(?:[^"\\\n]|\\.)*"$/s.test(s)) {
		try {
			return JSON.parse(s);
		} catch {
			return null;
		}
	}
	if (/^'(?:[^'\\\n]|\\.)*'$/s.test(s)) {
		try {
			return JSON.parse(`"${s.slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"')}"`);
		} catch {
			return null;
		}
	}
	if (/^`(?:[^`\\$]|\\.|\$(?!\{))*`$/s.test(s)) {
		return s.slice(1, -1).replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)/gs, (all, e) => {
			if (e[0] === 'u') return String.fromCodePoint(parseInt(e[1] === '{' ? e.slice(2, -1) : e.slice(1), 16));
			if (e[0] === 'x') return String.fromCharCode(parseInt(e.slice(1), 16));
			return { n: '\n', t: '\t', r: '\r', 0: '\0', b: '\b', f: '\f', v: '\v' }[e] ?? e;
		});
	}
	return null;
}

// Extract from one block's text. Returns { strings: [{ kind, text, line, layer,
// layerName, prop? }], skipped: [{ line, reason }] } with lines 1-based.
export function extractFromCode(src) {
	const strings = [];
	const skipped = [];
	let i = 0;
	const lineAt = (pos) => {
		let n = 1;
		for (let k = 0; k < pos && k < src.length; k++) if (src[k] === '\n') n++;
		return n;
	};
	const firstNonSpace = (from, to) => {
		let k = from;
		while (k < to && /\s/.test(src[k])) k++;
		return k;
	};

	// Skip a quoted string or template literal starting at i (on the quote).
	function skipQuoted() {
		const q = src[i++];
		while (i < src.length && src[i] !== q) {
			if (src[i] === '\\') i++;
			else if (q === '`' && src[i] === '$' && src[i + 1] === '{') {
				i++;
				skipBraced();
				continue;
			}
			i++;
		}
		i++;
	}
	// i on a `{`: skip to its matching `}`. Returns the text between them.
	function skipBraced() {
		const innerStart = ++i;
		let depth = 1;
		while (i < src.length && depth > 0) {
			const ch = src[i];
			if (ch === '"' || ch === "'" || ch === '`') {
				skipQuoted();
				continue;
			}
			if (ch === '/' && src[i + 1] === '*') {
				const end = src.indexOf('*/', i + 2);
				i = end === -1 ? src.length : end + 2;
				continue;
			}
			if (ch === '{') depth++;
			else if (ch === '}') depth--;
			i++;
		}
		return src.slice(innerStart, i - 1);
	}

	function push(kind, raw, pos, ctx, extra = {}) {
		const text = raw.trim();
		if (!text) return;
		strings.push({ kind, text, line: lineAt(pos), layer: ctx.layer, layerName: ctx.layerName, ...extra });
	}

	// Parse one element at src[i] === '<'. ctx: the enclosing layer.
	function parseElement(ctx) {
		i++; // <
		const nameStart = i;
		while (i < src.length && /[A-Za-z0-9_.:-]/.test(src[i])) i++;
		const name = src.slice(nameStart, i);
		const attrs = [];
		// Attributes.
		for (;;) {
			while (i < src.length && /\s/.test(src[i])) i++;
			if (i >= src.length) return;
			if (src[i] === '/' && src[i + 1] === '>') {
				i += 2;
				finishAttrs(name, attrs, ctx);
				return;
			}
			if (src[i] === '>') {
				i++;
				break;
			}
			if (src[i] === '{') {
				skipBraced(); // {...spread}
				continue;
			}
			const aStart = i;
			while (i < src.length && /[^\s=/>]/.test(src[i])) i++;
			const aName = src.slice(aStart, i);
			let value = null;
			let valuePos = i;
			if (src[i] === '=') {
				i++;
				valuePos = i;
				if (src[i] === '"' || src[i] === "'") {
					const q = src[i];
					const end = src.indexOf(q, i + 1);
					value = decodeEntities(src.slice(i + 1, end === -1 ? src.length : end));
					i = end === -1 ? src.length : end + 1;
				} else if (src[i] === '{') {
					value = literalValue(skipBraced());
				}
			}
			if (!aName) i++;
			else attrs.push({ name: aName, value, pos: valuePos });
		}
		parseChildren(finishAttrs(name, attrs, ctx));
	}

	// Record attribute copy; returns the context for the element's children.
	function finishAttrs(name, attrs, ctx) {
		const nodeId = attrs.find((a) => a.name === 'data-node-id')?.value;
		const here = nodeId ? { layer: nodeId, layerName: attrs.find((a) => a.name === 'data-name')?.value ?? null } : ctx;
		const isComponent = /^[A-Z]/.test(name);
		for (const a of attrs) {
			if (typeof a.value !== 'string') continue;
			if (ATTR_COPY.has(a.name)) push('attr', a.value, a.pos, here, { prop: a.name });
			else if (isComponent && !PROP_SKIP.has(a.name) && !/^(data|aria)-/.test(a.name)) push('prop', a.value, a.pos, here, { prop: a.name });
		}
		return here;
	}

	function parseChildren(ctx) {
		while (i < src.length) {
			if (src[i] === '<' && src[i + 1] === '/') {
				const end = src.indexOf('>', i);
				i = end === -1 ? src.length : end + 1;
				return;
			}
			if (src[i] === '<') {
				parseElement(ctx);
				continue;
			}
			if (src[i] === '{') {
				const pos = i;
				const inner = skipBraced();
				const t = inner.trim();
				if (t === '' || /^\/\*[\s\S]*\*\/$/.test(t)) continue; // empty or a comment
				const value = literalValue(inner);
				if (value === null) skipped.push({ line: lineAt(pos), reason: `expression {${t.length > 40 ? `${t.slice(0, 40)}…` : t}} is not a plain literal` });
				else push('literal', value, firstNonSpace(pos + 1, i), ctx);
				continue;
			}
			const start = i;
			while (i < src.length && src[i] !== '<' && src[i] !== '{') i++;
			const raw = src.slice(start, i);
			if (raw.trim()) push('text', decodeEntities(jsxText(raw)), firstNonSpace(start, i), ctx);
		}
	}

	// Find each `return` followed by a JSX tree.
	const re = /\breturn\b\s*\(?\s*</g;
	let m;
	while ((m = re.exec(src))) {
		i = m.index + m[0].length - 1;
		if (!/[A-Za-z>]/.test(src[i + 1] || '')) continue;
		if (src[i + 1] === '>') {
			// Fragment <>...</>
			i += 2;
			parseChildren({ layer: null, layerName: null });
		} else parseElement({ layer: null, layerName: null });
		re.lastIndex = Math.max(re.lastIndex, i);
	}
	return { strings, skipped };
}

// Is this block the returned code? (rule 1: a `return` followed by a JSX tag.
// A tool note can quote data-node-id, so that alone doesn't count.)
export const isCodeBlock = (text) => /\breturn\b\s*\(?\s*<[A-Za-z>]/.test(text);

// Build the copy.json object for a saved design-context entry. Throws when the
// entry is missing or holds no code.
export function buildCopy(root, node, command) {
	const key = nodeFileKey(node);
	const dir = contextDir(key);
	const metaRel = `${dir}/meta.json`;
	if (!existsSync(path.join(root, metaRel))) throw new Error(`No get_design_context entry for ${node} (${metaRel}). Call it with excludeScreenshot and save it with npm run figma-save first.`);
	const meta = JSON.parse(readFileSync(path.join(root, metaRel), 'utf8'));
	if (meta.tool !== 'get_design_context') throw new Error(`${metaRel} is not a get_design_context entry.`);
	const blocks = readdirSync(path.join(root, dir))
		.filter((f) => /^\d{2,}\.txt$/.test(f))
		.sort();
	const sources = [];
	const notCode = [];
	const strings = [];
	const skipped = [];
	for (const f of blocks) {
		const rel = `${dir}/${f}`;
		const text = readFileSync(path.join(root, rel), 'utf8');
		if (!isCodeBlock(text)) {
			notCode.push(rel);
			continue;
		}
		sources.push(rel);
		const out = extractFromCode(text);
		for (const s of out.strings) strings.push({ ...s, file: rel });
		for (const s of out.skipped) skipped.push({ file: rel, ...s });
	}
	if (sources.length === 0) {
		throw new Error(`${dir}/ holds no code block (no returned JSX): Figma returned metadata only, or a note. Read smaller nodes (each section frame) and save those.`);
	}
	return {
		_generated: `GENERATED by \`${command}\` from the get_design_context blocks in ${dir}/ by fixed rules (docs/conventions/figma-store.md, "Copy"). Never edit: refresh the node and rerun.`,
		schemaVersion: 1,
		id: key,
		node: meta.node,
		readAt: meta.readAt,
		complete: meta.complete,
		sources,
		notCode,
		strings: strings.map((s, n) => ({
			id: `${key}-t${String(n + 1).padStart(2, '0')}`,
			kind: s.kind,
			text: s.text,
			layer: s.layer,
			layerName: s.layerName,
			...(s.prop ? { prop: s.prop } : {}),
			file: s.file,
			line: s.line,
		})),
		skipped,
	};
}

// Every copy id in the store (or in the given copy files): Map id -> string entry.
export function readCopyIndex(root, files) {
	const index = new Map();
	for (const rel of files) {
		const file = path.join(root, rel);
		if (!existsSync(file)) continue;
		try {
			const data = JSON.parse(readFileSync(file, 'utf8'));
			for (const s of Array.isArray(data.strings) ? data.strings : []) if (typeof s?.id === 'string') index.set(s.id, s);
		} catch {
			// a broken copy.json is reported by its own schema check
		}
	}
	return index;
}
