// scripts/design-check.mjs
// Design readiness check (spec 16 B24, runbook A5.1). Read-only on Figma: it reads
// docs/figma.json and the saved get_metadata results in docs/figma-cache/raw/,
// checks them against the client's design tier (S17, docs/figma.json tier) and
// writes the fix list:
//
//   docs/reviews/<date>-design-readiness.json   (schema: design-readiness.schema.json)
//   docs/reviews/<date>-design-readiness.html   (for Alyssa, npm run render-design-readiness)
//
//   npm run design-check
//
// Essentials: <Page>-Desktop / <Page>-Mobile names and pairs (a name figma-map
// matched only through a loose rule is still a rename), a mobile frame per page,
// section frames named, stray top-level frames on the web canvas, build-plan pages
// against figma.json. Full adds: image and icon layers named, the same plain frames
// repeated where a component would do. What metadata can't show is listed as a
// manual check, never guessed. Refuses to run while a page's frames aren't in the
// store (save them first: get_metadata + npm run figma-save).

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { c, ok, info, warn, fail } from './lib/args.mjs';
import { nodeFileKey, rawMetaPath, readJson } from './lib/figma-store.mjs';
import { classifyName, findNode, frameLink, savedCanvases } from './lib/figma-map.mjs';
import { readBuildPlan, readFigma } from './lib/docs.mjs';
import { pageFileKey } from './lib/names.mjs';
import { validateFile } from './lib/validate.mjs';
import { renderDesignReadiness } from './render-design-readiness.mjs';

const root = process.cwd();

// Figma's own default layer names: "Frame 114", "Group 6", "Rectangle 3", "Vector".
const DEFAULT_NAME = /^(Frame|Group|Rectangle|Ellipse|Line|Arrow|Polygon|Star|Vector|Section|Slice|Image|Union|Subtract|Intersect|Exclude|Component|Instance)( \d+)?$/;
// Layers that draw an image or an icon (Full: named).
const SHAPE_TYPES = new Set(['rectangle', 'rounded-rectangle', 'ellipse', 'vector', 'boolean-operation', 'star', 'polygon', 'regular-polygon', 'line']);
const INSTANCE_TYPES = new Set(['symbol', 'instance', 'component', 'component-set']);
const REPEAT_MIN_NODES = 3;

// ── Inputs ───────────────────────────────────────────────────────────────────
const figma = readFigma(root);
if (figma.status !== 'filled') {
	fail(`docs/figma.json is ${figma.status === 'template' ? 'still the template' : figma.status}${figma.errors.length ? ` (${figma.errors.join('; ')})` : ''}. Fill it first: npm run figma-map (runbook A5.1).`);
}
const tier = figma.tier;
const full = tier === 'full';
const fileLink = figma.fileLink;
const link = (node) => frameLink(fileLink, node);
const plan = readBuildPlan(path.join(root, 'docs'));
const canvases = savedCanvases(root);

const missing = [];
const found = new Map(); // node -> { tree, rel, canvas }
for (const p of figma.pages) {
	for (const part of [p.desktop, p.mobile]) {
		if (!part?.node) continue;
		const hit = findNode(root, part.node, canvases);
		if (hit) found.set(part.node, hit);
		else missing.push(`${p.key}: ${part.node}`);
	}
}
if (missing.length) {
	fail(`Not in the store, so nothing was checked:\n  ${missing.join('\n  ')}\n  Save each (get_metadata <node>, or the canvas that holds it) with npm run figma-save, then rerun.`);
}

// ── Checks ───────────────────────────────────────────────────────────────────
const items = [];
const add = (item) => items.push({ tier: 'essentials', page: null, node: null, name: null, link: null, ...item });
const nodeRef = (n) => ({ node: n.attrs.id, name: n.attrs.name ?? '', link: link(n.attrs.id) });

const pages = figma.pages.map((p) => {
	const frame = (part) => (part?.node ? { node: part.node, name: found.get(part.node)?.tree.attrs.name ?? null, link: link(part.node) } : null);
	return { key: p.key, desktop: frame(p.desktop), mobile: frame(p.mobile) };
});

for (const p of pages) {
	const fk = pageFileKey(p.key);
	const dName = p.desktop.name;
	const dClass = classifyName(dName);
	const base = dClass.kind ? dClass.base : dName;

	// Frame names and pairs.
	for (const [part, kind] of [
		[p.desktop, 'Desktop'],
		[p.mobile, 'Mobile'],
	]) {
		if (!part) continue;
		const want = `${base}-${kind}`;
		if (part.name === want) continue;
		const cl = classifyName(part.name);
		const why = !cl.kind
			? `has no -${kind} suffix`
			: cl.kind !== kind.toLowerCase()
				? `is named as a ${cl.kind} frame`
				: cl.base !== base
					? `doesn't match its ${kind === 'Mobile' ? 'desktop' : 'mobile'} frame's name`
					: `uses another suffix form than "-${kind}"`;
		add({
			id: `frame-name-${nodeFileKey(part.node)}`,
			check: 'frame-name',
			page: p.key,
			...part,
			problem: `The ${kind.toLowerCase()} frame "${part.name}" ${why}.`,
			fix: `Rename it to "${want}", so every page reads <Page>-Desktop / <Page>-Mobile.`,
			suggestedName: want,
		});
	}

	if (!p.mobile) {
		add({
			id: `mobile-missing-${fk}`,
			check: 'mobile-missing',
			page: p.key,
			...p.desktop,
			problem: `No mobile frame for this page in docs/figma.json.`,
			fix: `Add a "${base}-Mobile" frame next to "${dName}" (or tell Jordan its name if it exists).`,
		});
	}

	// Section frames: the page frame's direct children.
	for (const part of [p.desktop, p.mobile].filter(Boolean)) {
		const tree = found.get(part.node).tree;
		for (const s of tree.children) {
			if (!DEFAULT_NAME.test(s.attrs.name ?? '')) continue;
			add({
				id: `section-name-${nodeFileKey(s.attrs.id)}`,
				check: 'section-name',
				page: p.key,
				...nodeRef(s),
				problem: `A section layer in "${part.name}" still has Figma's default name "${s.attrs.name}".`,
				fix: 'Name it for what the section is (Hero, Services, Testimonials...): the name becomes the section in the build.',
			});
		}
		if (full) fullChecks(p.key, part, tree);
	}
}

// Stray top-level frames on the canvas(es) holding the pages.
const pageNodes = new Set(pages.flatMap((p) => [p.desktop.node, p.mobile?.node]).filter(Boolean));
const styleNode = figma.styleGuide?.node ?? null;
for (const cv of canvases.filter((cv) => cv.tree.children.some((n) => pageNodes.has(n.attrs.id)))) {
	for (const n of cv.tree.children) {
		if (pageNodes.has(n.attrs.id) || n.attrs.id === styleNode) continue;
		add({
			id: `stray-frame-${nodeFileKey(n.attrs.id)}`,
			check: 'stray-frame',
			...nodeRef(n),
			problem: `"${n.attrs.name ?? ''}" sits on the "${cv.name}" page with the final designs, but it is no page of the site.`,
			fix: 'Move it to the exploration page (or delete it), or tell Jordan which page it is.',
		});
	}
}

// Build plan against figma.json.
if (plan.pages.length) {
	const keys = pages.map((p) => p.key);
	for (const k of plan.pages.filter((k) => !keys.includes(k))) {
		add({
			id: `plan-missing-${pageFileKey(k)}`,
			check: 'plan-missing',
			page: k,
			problem: `The build plan lists the page "${k}", and no design frame is mapped to it.`,
			fix: `Design "${k}" as a <Page>-Desktop / <Page>-Mobile pair, or tell Jordan which frames it is.`,
		});
	}
	for (const k of keys.filter((k) => !plan.pages.includes(k))) {
		add({
			id: `plan-extra-${pageFileKey(k)}`,
			check: 'plan-extra',
			page: k,
			...pages.find((p) => p.key === k).desktop,
			problem: `"${k}" has design frames, and the build plan doesn't list it as a page.`,
			fix: 'Jordan: add it to the build plan, or drop it from docs/figma.json.',
		});
	}
}

// ── Full: image and icon layers named, repeats as components ───────────────
function fullChecks(page, part, tree) {
	const seen = new Set();
	const walk = (n, depth) => {
		if (INSTANCE_TYPES.has(n.type)) return; // named by its component
		if (depth >= 2 && isGraphic(n) && DEFAULT_NAME.test(n.attrs.name ?? '') && !seen.has(n.attrs.id)) {
			seen.add(n.attrs.id);
			add({
				id: `layer-name-${nodeFileKey(n.attrs.id)}`,
				check: 'layer-name',
				tier: 'full',
				page,
				...nodeRef(n),
				problem: `An image or icon layer in "${part.name}" still has Figma's default name "${n.attrs.name}".`,
				fix: 'Name it for what it shows (Logo, Phone icon, Team photo).',
			});
			return;
		}
		n.children.forEach((ch) => walk(ch, depth + 1));
	};
	walk(tree, 0);

	// Same plain-frame subtree (types and names) more than once in this frame.
	const shapes = new Map(); // shape -> [node]
	const collect = (n) => {
		if (INSTANCE_TYPES.has(n.type)) return;
		if ((n.type === 'frame' || n.type === 'group') && size(n) >= REPEAT_MIN_NODES) {
			const s = shape(n);
			if (!shapes.has(s)) shapes.set(s, []);
			shapes.get(s).push(n);
		}
		n.children.forEach(collect);
	};
	tree.children.forEach(collect);
	const reported = new Set();
	for (const list of shapes.values()) {
		if (list.length < 2) continue;
		const first = list[0];
		if (list.some((n) => reported.has(n))) continue;
		const inside = (n) => [...reported].some((r) => r !== n && contains(r, n));
		if (inside(first)) continue;
		list.forEach((n) => reported.add(n));
		add({
			id: `repeat-${nodeFileKey(first.attrs.id)}`,
			check: 'repeat',
			tier: 'full',
			page,
			...nodeRef(first),
			problem: `"${first.attrs.name ?? ''}" appears ${list.length} times in "${part.name}" as plain layers, not as a component.`,
			fix: 'Make it a component (variants for its versions) and use instances of it.',
		});
	}
}

function isGraphic(n) {
	if (SHAPE_TYPES.has(n.type)) return true;
	// An icon drawn as a group or frame of shapes only.
	return (n.type === 'group' || n.type === 'frame') && n.children.length > 0 && n.children.every((ch) => SHAPE_TYPES.has(ch.type));
}
function size(n) {
	return 1 + n.children.reduce((sum, ch) => sum + size(ch), 0);
}
function shape(n) {
	return JSON.stringify([n.type, n.attrs.name ?? '', n.children.map(shape)]);
}
function contains(a, b) {
	return a.children.some((ch) => ch === b || contains(ch, b));
}

// ── Manual checks ────────────────────────────────────────────────────────────
const MANUAL = [
	['essentials', 'ready-for-dev', 'Frames marked Ready for dev', 'Mark every final page frame Ready for dev in Figma when it is final; mark it Changed if it is edited afterwards.'],
	['essentials', 'one-page', 'Final designs on one Figma page', 'Keep every final frame on one page and explorations on another (the saved metadata shows only the pages Jordan saved).'],
	['essentials', 'buttons', "Buttons use the style guide's button styles", 'Check every button against the style guide: same styles, no one-off buttons.'],
	['essentials', 'mobile-text', 'Mobile text sizes in the mobile frames', 'Use the mobile heading and text sizes in the mobile frames, not the desktop ones.'],
	['full', 'variables', 'Colour, text and spacing variables', "Bind colours (hover states too), text styles and spacing to variables. The saved metadata doesn't show bindings."],
	['full', 'auto-layout', 'Auto layout', 'Use auto layout on sections and repeated parts.'],
	['full', 'states', 'Focus and error states in the style guide', 'Draw focus and error states for buttons, links and form fields in the style guide.'],
];
const manual = MANUAL.filter(([t]) => full || t === 'essentials').map(([t, id, title, how]) => ({ id: `manual-${id}`, tier: t, title, how }));

// ── Write ────────────────────────────────────────────────────────────────────
const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const id = `${date}-design-readiness`;
const rel = `docs/reviews/${id}.json`;
const usedRaw = [...new Set([...found.values()].map((f) => f.rel))].sort();
const review = {
	$schema: '../schemas/design-readiness.schema.json',
	schemaVersion: 1,
	id,
	date,
	createdAt: now.toISOString().replace(/\.\d{3}Z$/, 'Z'),
	tier,
	file: fileLink,
	sources: usedRaw.map((r) => ({ path: r, readAt: readJson(root, rawMetaPath(path.basename(r, path.extname(r))))?.readAt ?? null })),
	pages,
	items,
	manual,
};

mkdirSync(path.join(root, 'docs/reviews'), { recursive: true });
writeFileSync(path.join(root, rel), `${JSON.stringify(review, null, '\t')}\n`);
const check = validateFile(root, rel, 'design-readiness.schema.json');
if (!check.ok) fail(`${rel} fails its schema: ${check.errors.map((e) => `${e.path} ${e.message}`).join('; ')}`);

const html = renderDesignReadiness(root, rel);

console.log(c.bold(`\nDesign readiness (${tier})`));
const byCheck = Object.groupBy(items, (i) => i.check);
for (const [check, list] of Object.entries(byCheck)) console.log(`  ${c.yellow(String(list.length).padStart(3))} ${check}`);
if (items.length === 0) ok('No problems the saved metadata can show.');
info(`${manual.length} manual check${manual.length === 1 ? '' : 's'} (listed at the end of the HTML)`);
ok(rel);
ok(html);
if (canvases.some((cv) => !cv.complete)) warn('A saved canvas is incomplete: frames missing from it were not checked.');
