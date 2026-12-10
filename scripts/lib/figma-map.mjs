// scripts/lib/figma-map.mjs
// Frame names -> site pages (spec 16 B24), by fixed rules, never a guess. Used by
// npm run figma-map (proposes docs/figma.json pages) and npm run design-check
// (flags names that only matched through a loose rule). Rules, in words:
// docs/conventions/figma-store.md "Mapping frames to pages".
//
// Reads only the store (docs/figma-cache/raw/): the page list (file.txt) and every
// saved canvas (a get_metadata result whose root is a <canvas>).

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { slugify } from './names.mjs';
import { parseMetadata } from './figma-xml.mjs';
import { RAW, FILE_KEY, nodeFileKey, rawMetaPath, rawPath, readJson } from './figma-store.mjs';

// <base><separator><Desktop | Mobile>, case-insensitive. Separators, in order:
// " - ", "-", " ", none. The exact form is <base>-Desktop / <base>-Mobile.
const SUFFIX_RE = /^(.+?)( - |-| |)(desktop|mobile)$/i;
const EXACT = { desktop: 'Desktop', mobile: 'Mobile' };

// The home route: exactly these base names (case-insensitive, after the suffix
// is stripped) map to `home`. Nothing else does.
const HOME_NAMES = new Set(['home', 'homepage']);
// Base names that look like the home page but aren't on that list: unmatched,
// so Jordan maps them by hand or Alyssa renames the frame. Never a guess.
const HOME_LOOKALIKES = new Set(['home', 'homepage', 'home-page', 'landing', 'landing-page']);

// name -> { base, kind: 'desktop' | 'mobile' | null, exact }
// exact is true only for <base>-Desktop / <base>-Mobile written exactly so.
export function classifyName(name) {
	const m = String(name).match(SUFFIX_RE);
	if (!m || !m[1].trim()) return { base: String(name).trim(), kind: null, exact: false };
	const kind = m[3].toLowerCase();
	return { base: m[1].trim(), kind, exact: m[2] === '-' && m[3] === EXACT[kind] && m[1] === m[1].trim() };
}

// Base name -> page key: `Home` / `Homepage` (any case) -> home; else slugify
// (lowercase, spaces and other non-letters -> hyphens). A home look-alike
// (`Landing`, `Home Page`, `Landing Page`) -> null with lookalike: true.
export function pageKeyFromName(base) {
	const trimmed = String(base).trim();
	if (HOME_NAMES.has(trimmed.toLowerCase())) return { key: 'home', lookalike: false };
	const key = slugify(trimmed);
	if (HOME_LOOKALIKES.has(key)) return { key: null, lookalike: true };
	return { key, lookalike: false };
}

// The saved page list (raw/file.txt): [{ node, name }] from its "- 12:34: Name"
// lines, in order. [] when it isn't saved.
export function readPageList(root) {
	const file = path.join(root, rawPath(FILE_KEY));
	if (!existsSync(file)) return [];
	return [...readFileSync(file, 'utf8').matchAll(/^- (\d+:\d+): (.*)$/gm)].map((m) => ({ node: m[1], name: m[2].replace(/\r$/, '') }));
}

// Every saved canvas: [{ key, node, name, rel, tree, complete, link }].
export function savedCanvases(root) {
	const dir = path.join(root, RAW);
	if (!existsSync(dir)) return [];
	const out = [];
	for (const f of readdirSync(dir).filter((n) => n.endsWith('.xml')).sort()) {
		const key = f.slice(0, -4);
		const rel = rawPath(key);
		const parsed = parseMetadata(readFileSync(path.join(root, rel), 'utf8'));
		if (parsed.root?.type !== 'canvas') continue;
		const meta = readJson(root, rawMetaPath(key));
		out.push({
			key,
			node: parsed.root.attrs.id,
			name: parsed.root.attrs.name ?? '',
			rel,
			tree: parsed.root,
			complete: parsed.closed && meta?.complete !== false,
			link: meta?.link ?? null,
		});
	}
	return out;
}

// Find a node in the store: its own raw entry first, else inside a saved canvas.
// -> { tree, rel, canvas } or null.
export function findNode(root, node, canvases = savedCanvases(root)) {
	const key = nodeFileKey(node);
	const own = path.join(root, rawPath(key));
	if (existsSync(own)) {
		const parsed = parseMetadata(readFileSync(own, 'utf8'));
		if (parsed.root?.attrs.id === node) return { tree: parsed.root, rel: rawPath(key), canvas: null };
	}
	for (const c of canvases) {
		const hit = findIn(c.tree, node);
		if (hit) return { tree: hit, rel: c.rel, canvas: c };
	}
	return null;
}

function findIn(n, id) {
	if (n.attrs.id === id) return n;
	for (const ch of n.children) {
		const hit = findIn(ch, id);
		if (hit) return hit;
	}
	return null;
}

// True when the tree holds a node with this id anywhere.
export const treeHasNode = (tree, id) => Boolean(findIn(tree, id));

// The matching rules. canvases from savedCanvases(); planPages the build plan's
// page keys ([] when it has none). Returns
//   pages:     [{ key, desktop: frame, mobile: frame | null }]  (document order)
//   unmatched: [{ ...frame, reason }]
//   planMissing: build-plan page keys no frame pair proposes
// frame: { node, name, type, canvas: { node, name }, rule }
//   rule: 'exact' (<base>-Desktop / -Mobile), 'loose' (another suffix form or
//   case), 'no-suffix' (a desktop known only by its Mobile partner).
export function mapFrames(canvases, planPages = []) {
	const unmatched = [];
	const groups = new Map(); // key -> { desktop: [], mobile: [], plain: [] }
	let order = 0;
	for (const c of canvases) {
		for (const n of c.tree.children) {
			const frame = { node: n.attrs.id, name: n.attrs.name ?? '', type: n.type, canvas: { node: c.node, name: c.name }, order: order++ };
			if (n.type !== 'frame') {
				unmatched.push({ ...frame, reason: `a top-level ${n.type}, not a frame` });
				continue;
			}
			if (n.attrs.hidden === 'true') {
				unmatched.push({ ...frame, reason: 'hidden in Figma' });
				continue;
			}
			const cl = classifyName(frame.name);
			const { key, lookalike } = pageKeyFromName(cl.base);
			if (lookalike) {
				unmatched.push({ ...frame, reason: `"${cl.base}" could be the home page, but only Home and Homepage map to home: rename it or map it by hand` });
				continue;
			}
			if (!key) {
				unmatched.push({ ...frame, reason: 'the name gives no page key' });
				continue;
			}
			if (!groups.has(key)) groups.set(key, { desktop: [], mobile: [], plain: [] });
			const g = groups.get(key);
			const rule = cl.exact ? 'exact' : 'loose';
			if (cl.kind === 'desktop') g.desktop.push({ ...frame, rule });
			else if (cl.kind === 'mobile') g.mobile.push({ ...frame, rule });
			else g.plain.push({ ...frame, rule: 'no-suffix' });
		}
	}

	const pages = [];
	for (const [key, g] of groups) {
		const all = [...g.desktop, ...g.mobile, ...g.plain];
		const drop = (frames, reason) => frames.forEach((f) => unmatched.push({ ...f, reason }));
		if (g.desktop.length > 1 || g.mobile.length > 1) {
			drop(all, `more than one ${g.desktop.length > 1 ? 'Desktop' : 'Mobile'} frame for page "${key}"`);
			continue;
		}
		let desktop = g.desktop[0] || null;
		let plain = g.plain;
		const mobile = g.mobile[0] || null;
		if (!desktop && mobile && plain.length === 1) {
			desktop = plain[0];
			plain = [];
		} else if (!desktop && mobile && plain.length > 1) {
			drop(all, `more than one frame without a suffix could be the desktop of page "${key}"`);
			continue;
		}
		if (!desktop) {
			drop(all, mobile ? 'a Mobile frame with no desktop frame to pair with' : 'no Desktop or Mobile suffix, and no Mobile frame of the same name');
			continue;
		}
		drop(plain, `page "${key}" already has a Desktop frame; this one has no suffix`);
		if (planPages.length && !planPages.includes(key)) {
			drop([desktop, mobile].filter(Boolean), `page key "${key}" is not in the build plan's page list`);
			continue;
		}
		pages.push({ key, desktop, mobile });
	}
	pages.sort((a, b) => a.desktop.order - b.desktop.order);
	unmatched.sort((a, b) => a.order - b.order);
	const keys = pages.map((p) => p.key);
	return {
		pages: pages.map((p) => ({ key: p.key, desktop: dropOrder(p.desktop), mobile: p.mobile && dropOrder(p.mobile) })),
		unmatched: unmatched.map(dropOrder),
		planMissing: planPages.filter((k) => !keys.includes(k)),
	};
}

 
const dropOrder = ({ order, ...rest }) => rest;

// A frame link from the file link: <file>?node-id=12-34 (the file's own query dropped).
export function frameLink(fileLink, node) {
	const base = String(fileLink).split(/[?#]/)[0];
	return `${base}?node-id=${node.replace(/:/g, '-')}`;
}
