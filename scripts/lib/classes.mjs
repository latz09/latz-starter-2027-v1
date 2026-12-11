// scripts/lib/classes.mjs
// Tailwind class check (spec 16 B12), shared by npm run report and npm run check.
// Reads every className in the files tailwind.config.js `content` names and
// sorts each class into:
//   undefined   Tailwind produces no CSS for it with this project's config
//               (bg-gray-500, text-lg, a typo). Decided by the installed
//               tailwindcss itself: app/globals.css is run through it with the
//               classes as content, so config keys, theme.js classes, plugins
//               and globals.css @layer rules all count. No hand-kept list.
//   arbitrary   a bracket value (min-h-[70svh], bg-dark/[0.3], [mask:none]).
//               Not listed under ARBITRARY_EXEMPT, or on a line carrying an
//               `arbitrary-ok: <reason>` marker (then it is counted as marked).
//   cantCheck   a class built at runtime (`py-${n}`) or a className that is a
//               variable/expression with no string in it (siteTone.border):
//               a note, never an error. className={className} pass-through is
//               skipped (the caller's string is checked where it is written).
// Read-only. Async: Tailwind runs through postcss.

import { readFileSync, globSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

// The one path whose arbitrary values are not listed: the dev-only /design
// preview shows raw sizes on purpose. The undefined-class check still runs there.
export const ARBITRARY_EXEMPT = ['components/design/'];

// Tailwind's marker classes: they produce no CSS of their own, only enable
// group-*/peer-* variants (also named: group/card).
const MARKERS = /^(group|peer)(\/[\w-]+)?$/;

// `arbitrary-ok: <reason>` on the class's own line, or alone on the line above.
const MARKER_RE = /arbitrary-ok\b:?\s*(.*?)\s*(\*\/|\}|$)/;

const posix = (p) => p.split(path.sep).join('/');

// ── Extraction ─────────────────────────────────────────────────────────────
// Every className value in one file's text: { tokens: [{ cls, offset }], notes: [{ offset, text }] }.
export function extractClasses(text) {
	const tokens = [];
	const notes = [];
	for (const m of text.matchAll(/\bclassName\s*=\s*/g)) {
		if (inComment(text, m.index)) continue;
		const start = m.index + m[0].length;
		const ch = text[start];
		if (ch === '"' || ch === "'") {
			const end = text.indexOf(ch, start + 1);
			if (end > start) pushTokens(text.slice(start + 1, end), start + 1, tokens);
		} else if (ch === '{') {
			const end = matchBrace(text, start);
			if (end > start) walkExpression(text, start + 1, end, tokens, notes, true);
		}
	}
	return { tokens, notes };
}

// A className written in a comment (a doc example: <h2 className="text-h3">)
// is not code: inside an open /* */, or after a // on its line (not a URL's ://).
function inComment(text, at) {
	if (text.lastIndexOf('/*', at) > text.lastIndexOf('*/', at)) return true;
	const lineStart = text.lastIndexOf('\n', at) + 1;
	return /(^|[^:])\/\//.test(text.slice(lineStart, at));
}

function pushTokens(chunk, offset, tokens) {
	for (const t of chunk.matchAll(/\S+/g)) tokens.push({ cls: t[0], offset: offset + t.index });
}

// Index of the brace closing the one at `open`, skipping strings and templates.
function matchBrace(text, open) {
	let depth = 0;
	for (let i = open; i < text.length; i++) {
		const ch = text[i];
		if (ch === '"' || ch === "'") i = text.indexOf(ch, i + 1);
		else if (ch === '`') i = templateEnd(text, i);
		else if (ch === '{') depth++;
		else if (ch === '}' && --depth === 0) return i;
		if (i < 0) return -1;
	}
	return -1;
}

function templateEnd(text, open) {
	for (let i = open + 1; i < text.length; i++) {
		if (text[i] === '\\') i++;
		else if (text[i] === '`') return i;
		else if (text[i] === '$' && text[i + 1] === '{') i = matchBrace(text, i + 1);
		if (i < 0) return -1;
	}
	return -1;
}

// Strings and template statics in text[from, to) are checkable; the rest is code.
function walkExpression(text, from, to, tokens, notes, top) {
	let sawString = false;
	for (let i = from; i < to; i++) {
		const ch = text[i];
		if (ch === '"' || ch === "'") {
			const end = text.indexOf(ch, i + 1);
			if (end < 0 || end > to) break;
			pushTokens(text.slice(i + 1, end), i + 1, tokens);
			sawString = true;
			i = end;
		} else if (ch === '`') {
			const end = templateEnd(text, i);
			if (end < 0 || end > to) break;
			walkTemplate(text, i + 1, end, tokens, notes);
			sawString = true;
			i = end;
		} else if (ch === '/' && text[i + 1] === '*') {
			i = text.indexOf('*/', i) + 1 || to;
		}
	}
	const code = text.slice(from, to).trim();
	if (!sawString && code && code !== 'className') notes.push({ offset: from, text: top ? `className={${code}}` : `\${${code}}` });
}

function walkTemplate(text, from, to, tokens, notes) {
	let i = from;
	let chunkStart = from;
	const flush = (end) => {
		const chunk = text.slice(chunkStart, end);
		for (const t of chunk.matchAll(/\S+/g)) {
			const s = chunkStart + t.index;
			const e = s + t[0].length;
			// A class glued to an interpolation (py-${n}) is built at runtime.
			const glued = (s === chunkStart && chunkStart !== from) || (e === end && end !== to);
			if (glued) notes.push({ offset: s, text: `built at runtime: ${t[0]}…` });
			else tokens.push({ cls: t[0], offset: s });
		}
	};
	while (i < to) {
		if (text[i] === '\\') i += 2;
		else if (text[i] === '$' && text[i + 1] === '{') {
			flush(i);
			const end = matchBrace(text, i + 1);
			walkExpression(text, i + 2, end, tokens, notes, false);
			i = end + 1;
			chunkStart = i;
		} else i++;
	}
	flush(to);
}

// ── Classification ─────────────────────────────────────────────────────────
// The utility part of a class: variants (lg:, hover:, [&>*]:) and ! dropped.
function utilityOf(cls) {
	let depth = 0;
	let last = 0;
	for (let i = 0; i < cls.length; i++) {
		if (cls[i] === '[') depth++;
		else if (cls[i] === ']') depth--;
		else if (cls[i] === ':' && depth === 0) last = i + 1;
	}
	return cls.slice(last).replace(/^!/, '');
}

export const isArbitrary = (cls) => {
	const u = utilityOf(cls);
	return /-\[.+\]$/.test(u) || /\/\[.+\]$/.test(u) || /^\[[a-z-]+:.+\]$/.test(u);
};

// The class names Tailwind produces CSS for, out of `candidates`.
export async function definedClasses(root, candidates) {
	const require = createRequire(path.join(root, 'package.json'));
	const postcss = require('postcss');
	const tailwind = require('tailwindcss');
	const configFile = path.join(root, 'tailwind.config.js');
	delete require.cache[configFile];
	const config = require(configFile);
	const cssFile = path.join(root, 'app/globals.css');
	const out = await postcss([tailwind({ ...config, content: [{ raw: [...candidates].join(' '), extension: 'html' }] })]).process(readFileSync(cssFile, 'utf8'), { from: cssFile });
	const found = new Set();
	const unescape = (s) => s.replace(/\\([0-9a-fA-F]{1,6}) ?|\\(.)/g, (_, hex, ch) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : ch));
	out.root.walkRules((rule) => {
		for (const sel of rule.selectors || []) {
			for (const m of sel.matchAll(/\.((?:\\[0-9a-fA-F]{1,6} ?|\\.|[\w-])+)/g)) found.add(unescape(m[1]));
		}
	});
	return found;
}

// The files Tailwind scans (tailwind.config.js content), as repo paths.
export function contentFiles(root) {
	const require = createRequire(path.join(root, 'package.json'));
	const config = require(path.join(root, 'tailwind.config.js'));
	const globs = (Array.isArray(config.content) ? config.content : config.content?.files || []).filter((g) => typeof g === 'string');
	const files = new Set();
	for (const g of globs) {
		for (const f of globSync(g.replace(/^\.\//, ''), { cwd: root })) files.add(posix(f));
	}
	return [...files].filter((f) => /\.(js|jsx|mjs|tsx?)$/.test(f)).sort();
}

// The whole check. files: repo paths (default: contentFiles). Returns
//   { undefined: [{ cls, file, line }], arbitrary: [...], marked: [{ cls, file, line, reason }],
//     badMarkers: [{ file, line }], cantCheck: [{ file, line, text }], files: n }
export async function checkClasses(root, { files } = {}) {
	const list = files || contentFiles(root);
	const found = [];
	const result = { undefined: [], arbitrary: [], marked: [], badMarkers: [], cantCheck: [], files: list.length };
	for (const file of list) {
		const text = readFileSync(path.join(root, file), 'utf8');
		const lineStarts = [0];
		for (let i = 0; i < text.length; i++) if (text[i] === '\n') lineStarts.push(i + 1);
		const lineOf = (offset) => {
			let lo = 0;
			let hi = lineStarts.length - 1;
			while (lo < hi) {
				const mid = (lo + hi + 1) >> 1;
				if (lineStarts[mid] <= offset) lo = mid;
				else hi = mid - 1;
			}
			return lo + 1;
		};
		const lines = text.split('\n');
		// The marker covering a line: on it, or alone (a comment line) just above it.
		const markerFor = (line) => {
			const own = lines[line - 1].match(MARKER_RE);
			if (own) return { line, reason: own[1] };
			const above = lines[line - 2];
			const m = above?.match(MARKER_RE);
			return m && /^\s*(\/\/|\/\*|\{\/\*)/.test(above) ? { line: line - 1, reason: m[1] } : null;
		};
		const { tokens, notes } = extractClasses(text);
		for (const t of tokens) found.push({ ...t, file, line: lineOf(t.offset), markerFor });
		for (const n of notes) result.cantCheck.push({ file, line: lineOf(n.offset), text: n.text.replace(/\s+/g, ' ').slice(0, 80) });
	}
	const defined = await definedClasses(root, new Set(found.map((t) => t.cls)));
	const badSeen = new Set();
	for (const t of found) {
		const at = { cls: t.cls, file: t.file, line: t.line };
		if (!defined.has(t.cls) && !MARKERS.test(t.cls)) result.undefined.push(at);
		if (!isArbitrary(t.cls) || ARBITRARY_EXEMPT.some((p) => t.file.startsWith(p))) continue;
		const marker = t.markerFor(t.line);
		if (marker?.reason) {
			result.marked.push({ ...at, reason: marker.reason });
			continue;
		}
		if (marker && !badSeen.has(`${t.file}:${marker.line}`)) {
			badSeen.add(`${t.file}:${marker.line}`);
			result.badMarkers.push({ file: t.file, line: marker.line });
		}
		result.arbitrary.push(at);
	}
	return result;
}
