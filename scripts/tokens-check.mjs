// scripts/tokens-check.mjs
// Token drift check (spec 16 B23, runbook A5 Changed step). Read-only: compares
// the style guide's Figma variables, as saved by figma-save
// (docs/figma-cache/vars/<node>.txt, from get_variable_defs on docs/figma.json
// styleGuide), with docs/style-guide/tokens.json and writes the drift report:
//
//   docs/reviews/<date>-tokens-drift.json   (schema: tokens-drift.schema.json)
//
//   npm run tokens-check
//
// Full tier only: on Essentials, or when the saved result holds no variables, it
// prints one line and stops (no report). Nothing in tokens.json changes here:
// Jordan approves items by id, then /theme writes each approved item's
// `suggested` value at its `tokensPath` and runs npm run theme.
//
// Fixed rules, no judgment:
//   - The saved text is a JSON object, name -> value, exactly as received.
//     "#RRGGBB" is a colour; "Font(family: ..., style: ..., size, weight,
//     lineHeight, letterSpacing)" is a text style; anything else is listed under
//     notCompared, never judged.
//   - Colours match a slot by name (tokens colors.<slot>.name, case and spacing
//     ignored; several slots may share one variable); with no name match, a
//     variable no slot names with the same hex is a rename. Hexes compare
//     normalised.
//   - Styles match by guideName (else the key's default label: H1, Hero Title,
//     Paragraph...). size: px (rem x 16). lineHeight: a ratio, rounded to 2
//     places (a Figma value over 4 is px, divided by the size; tokens' "normal"
//     isn't compared). letterSpacing: the MCP gives no unit, so its number is
//     compared with tokens' number in its own unit (% or px; em / rem x 100 as
//     %; absent = 0), and the suggestion keeps tokens' unit (% when absent).
//     fontStyle: italic when the Figma style name says Italic. family: the
//     style's font (heading or body, the same rule as npm run theme).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { c, ok, info, warn, fail } from './lib/args.mjs';
import { nodeFileKey, readJson, varsMetaPath, varsPath } from './lib/figma-store.mjs';
import { readFigma } from './lib/docs.mjs';
import { normHex } from './lib/color.mjs';
import { validateFile } from './lib/validate.mjs';

const root = process.cwd();
const TOKENS_REL = 'docs/style-guide/tokens.json';
const SLOTS = ['primary', 'secondary', 'accent', 'tertiary', 'dark', 'light'];

// ── Inputs ───────────────────────────────────────────────────────────────────
const figma = readFigma(root);
if (figma.status !== 'filled') {
	fail(`docs/figma.json is ${figma.status === 'template' ? 'still the template' : figma.status}${figma.errors.length ? ` (${figma.errors.join('; ')})` : ''}. Fill it first: npm run figma-map (runbook A5.1).`);
}
if (figma.tier !== 'full') {
	info(`Token drift check skipped: design tier is ${figma.tier ?? 'not set'} (Full only, spec 16 S17). /theme reads the style guide's design context instead.`);
	process.exit(0);
}
const styleNode = figma.styleGuide?.node;
if (!styleNode) fail('docs/figma.json has no styleGuide link. Add it (runbook A5.1).');

const key = nodeFileKey(styleNode);
const varsRel = varsPath(key);
if (!existsSync(path.join(root, varsRel))) {
	fail(`No saved variables for the style guide (${varsRel}).\n  Call get_variable_defs on ${styleNode}, then: npm run figma-save -- get_variable_defs ${styleNode} <the file Claude Code wrote>`);
}
const varsText = readFileSync(path.join(root, varsRel), 'utf8');
let vars = null;
try {
	vars = JSON.parse(varsText);
} catch {
	vars = null;
}
if (!vars || typeof vars !== 'object' || Array.isArray(vars) || Object.keys(vars).length === 0) {
	const head = varsText.trim().slice(0, 60);
	info(`Token drift check skipped: the style guide has no Figma variables (${varsRel}${head ? `: "${head}"` : ' is empty'}).`);
	process.exit(0);
}

if (!existsSync(path.join(root, TOKENS_REL))) fail(`No ${TOKENS_REL}: run /theme first.`);
const shape = validateFile(root, TOKENS_REL, 'tokens.schema.json');
if (!shape.ok) fail(`${TOKENS_REL} fails its schema: ${shape.errors.map((e) => `${e.path} ${e.message}`).join('; ')}`);
const tokens = JSON.parse(readFileSync(path.join(root, TOKENS_REL), 'utf8'));

// ── Parse the variables ──────────────────────────────────────────────────────
const HEX = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;
const colorVars = [];
const fontVars = [];
const notCompared = [];
for (const [name, value] of Object.entries(vars)) {
	if (typeof value === 'string' && HEX.test(value.trim())) colorVars.push({ name, value: value.trim() });
	else if (typeof value === 'string' && /^Font\(.*\)$/s.test(value.trim())) {
		const font = parseFont(value.trim());
		if (font) fontVars.push({ name, value: value.trim(), font });
		else notCompared.push({ name, value });
	} else notCompared.push({ name, value: typeof value === 'object' ? JSON.stringify(value) : value });
}

function parseFont(s) {
	const body = s.slice(5, -1);
	const fam = body.match(/family:\s*"((?:[^"\\]|\\.)*)"/);
	const rest = body.replace(/family:\s*"(?:[^"\\]|\\.)*"\s*,?/, '');
	const f = { family: fam ? fam[1] : null };
	for (const m of rest.matchAll(/(\w+):\s*([^,]+)/g)) f[m[1]] = m[2].trim();
	const num = (k) => (f[k] != null && !Number.isNaN(Number(f[k])) ? Number(f[k]) : null);
	if (!f.family || num('size') == null) return null;
	return {
		family: f.family,
		style: f.style ?? '',
		size: num('size'),
		weight: num('weight'),
		lineHeight: num('lineHeight'),
		letterSpacing: num('letterSpacing'),
	};
}

// ── Compare ──────────────────────────────────────────────────────────────────
const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const round = (n, d) => parseFloat(Number(n).toFixed(d));
const items = [];
const usedIds = new Set();
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'unnamed';
const uniqueId = (id) => {
	let out = id;
	for (let n = 2; usedIds.has(out); n++) out = `${id}-${n}`;
	usedIds.add(out);
	return out;
};
const add = (item) =>
	items.push({ token: null, figmaName: null, field: null, tokensPath: null, tokensValue: null, figmaValue: null, suggested: null, ...item, id: uniqueId(item.id) });

// Colours.
const usedColors = new Set();
const unmatchedSlots = [];
for (const slot of SLOTS) {
	const tc = tokens.colors[slot];
	// Slots may share a variable (a 4-colour guide fills six slots), so a match doesn't use it up.
	const v = colorVars.find((x) => norm(x.name) === norm(tc.name));
	if (!v) {
		unmatchedSlots.push(slot);
		continue;
	}
	usedColors.add(v);
	if (normHex(v.value) !== normHex(tc.hex)) {
		add({
			id: `color-${slot}-hex`,
			kind: 'color',
			change: 'changed',
			token: slot,
			figmaName: v.name,
			field: 'hex',
			tokensPath: `colors.${slot}.hex`,
			tokensValue: tc.hex,
			figmaValue: v.value,
			suggested: v.value,
			problem: `"${v.name}" is ${v.value} in Figma, ${tc.hex} in tokens.json (${slot}).`,
		});
	}
}
for (const slot of unmatchedSlots) {
	const tc = tokens.colors[slot];
	const v = colorVars.find((x) => normHex(x.value) === normHex(tc.hex) && !SLOTS.some((s) => norm(tokens.colors[s].name) === norm(x.name)));
	if (v) {
		usedColors.add(v);
		add({
			id: `color-${slot}-name`,
			kind: 'color',
			change: 'renamed',
			token: slot,
			figmaName: v.name,
			field: 'name',
			tokensPath: `colors.${slot}.name`,
			tokensValue: tc.name,
			figmaValue: v.name,
			suggested: v.name,
			problem: `${slot} (${tc.hex}) is "${v.name}" in Figma, "${tc.name}" in tokens.json: same hex, renamed.`,
		});
	} else {
		add({
			id: `color-${slot}-missing`,
			kind: 'color',
			change: 'missing',
			token: slot,
			tokensValue: tc.hex,
			problem: `No Figma colour variable named "${tc.name}" or with ${tc.hex} (${slot}): removed, or renamed and recoloured.`,
		});
	}
}
for (const v of colorVars.filter((x) => !usedColors.has(x))) {
	add({
		id: `new-color-${slug(v.name)}`,
		kind: 'color',
		change: 'new',
		figmaName: v.name,
		figmaValue: v.value,
		problem: `"${v.name}" (${v.value}) is a Figma colour variable tokens.json doesn't have. Which slot, if any, is Jordan's call.`,
	});
}

// Styles.
const HEADINGS = /^h[1-6]$/;
const label = (k) => {
	if (k === 'hero-title') return 'Hero Title';
	if (HEADINGS.test(k)) return k.toUpperCase();
	return k.replace(/^text-/, '').split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
};
const split = !!tokens.fonts.body?.family;
const roleOf = (k, s) => (!split ? 'heading' : s.font ? s.font : HEADINGS.test(k) || k === 'hero-title' ? 'heading' : 'body');
const pxOf = (v) => {
	const s = String(v).trim();
	const n = parseFloat(s);
	return s.endsWith('rem') ? n * 16 : n;
};
const ratioOf = (v, sizePx) => {
	if (typeof v === 'number') return v;
	const s = String(v).trim();
	if (s === 'normal') return null;
	const n = parseFloat(s);
	if (s.endsWith('%')) return n / 100;
	if (s.endsWith('px') || s.endsWith('rem')) return pxOf(s) / sizePx;
	return n;
};
const spacingOf = (v) => {
	if (v == null) return { n: 0, unit: null };
	const s = String(v).trim();
	const n = parseFloat(s);
	if (s.endsWith('em')) return { n: round(n * 100, 3), unit: '%', converted: true }; // em and rem
	return { n, unit: s.endsWith('px') ? 'px' : '%' };
};

const usedFonts = new Set();
for (const [k, s] of Object.entries(tokens.styles)) {
	const name = s.guideName || label(k);
	const v = fontVars.find((x) => norm(x.name) === norm(name));
	if (!v) {
		add({
			id: `style-${k}-missing`,
			kind: 'style',
			change: 'missing',
			token: k,
			problem: `No Figma text style variable named "${name}" (${k}): removed or renamed.`,
		});
		continue;
	}
	usedFonts.add(v);
	const f = v.font;
	const sizePx = pxOf(s.size);
	const diff = (field, tokensValue, figmaValue, suggested, tokensPath, problem) =>
		add({
			id: `style-${k}-${field.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`,
			kind: 'style',
			change: 'changed',
			token: k,
			figmaName: v.name,
			field,
			tokensPath,
			tokensValue,
			figmaValue,
			suggested,
			problem: `"${v.name}" ${problem}`,
		});

	if (round(f.size, 2) !== round(sizePx, 2)) {
		diff('size', s.size, f.size, `${f.size}px`, `styles.${k}.size`, `size is ${f.size}px in Figma, ${s.size} in tokens.json.`);
	}
	if (f.weight != null && f.weight !== s.weight) {
		diff('weight', s.weight, f.weight, f.weight, `styles.${k}.weight`, `weight is ${f.weight} in Figma, ${s.weight} in tokens.json.`);
	}
	if (f.lineHeight != null) {
		const figmaRatio = round(f.lineHeight > 4 ? f.lineHeight / f.size : f.lineHeight, 3);
		const tokenRatio = ratioOf(s.lineHeight, sizePx);
		if (tokenRatio != null && round(figmaRatio, 2) !== round(tokenRatio, 2)) {
			diff('lineHeight', s.lineHeight, f.lineHeight, figmaRatio, `styles.${k}.lineHeight`, `line height is ${figmaRatio} in Figma, ${s.lineHeight} in tokens.json.`);
		}
	}
	if (f.letterSpacing != null) {
		const t = spacingOf(s.letterSpacing);
		if (round(f.letterSpacing, 3) !== round(t.n, 3)) {
			const unit = s.letterSpacing == null || t.converted ? '%' : t.unit;
			diff(
				'letterSpacing',
				s.letterSpacing ?? null,
				f.letterSpacing,
				`${round(f.letterSpacing, 3)}${unit}`,
				`styles.${k}.letterSpacing`,
				`letter spacing is ${f.letterSpacing} in Figma (no unit given), ${s.letterSpacing ?? 'not set'} in tokens.json.`,
			);
		}
	}
	const figmaItalic = /italic/i.test(f.style) ? 'italic' : 'normal';
	if (figmaItalic !== (s.fontStyle || 'normal')) {
		diff('fontStyle', s.fontStyle ?? null, f.style, figmaItalic, `styles.${k}.fontStyle`, `is ${figmaItalic} in Figma (style ${f.style}), ${s.fontStyle || 'normal'} in tokens.json.`);
	}
	const role = roleOf(k, s);
	const roleFamily = tokens.fonts[role]?.family;
	if (norm(f.family) !== norm(roleFamily)) {
		const other = role === 'heading' ? 'body' : 'heading';
		const otherFamily = split ? tokens.fonts[other]?.family : null;
		if (otherFamily && norm(f.family) === norm(otherFamily)) {
			diff('family', role, f.family, other, `styles.${k}.font`, `uses ${f.family} in Figma, the ${other} font; tokens.json gives it the ${role} font (${roleFamily}).`);
		} else {
			diff('family', roleFamily, f.family, f.family, `fonts.${role}.family`, `uses ${f.family} in Figma; its font in tokens.json (${role}) is ${roleFamily}.`);
		}
	}
}
for (const v of fontVars.filter((x) => !usedFonts.has(x))) {
	add({
		id: `new-style-${slug(v.name)}`,
		kind: 'style',
		change: 'new',
		figmaName: v.name,
		figmaValue: v.value,
		problem: `"${v.name}" is a Figma text style tokens.json doesn't have. Whether it becomes a style (and its key) is Jordan's call.`,
	});
}

// ── Write ────────────────────────────────────────────────────────────────────
const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const id = `${date}-tokens-drift`;
const rel = `docs/reviews/${id}.json`;
const varsMeta = readJson(root, varsMetaPath(key));
const report = {
	$schema: '../schemas/tokens-drift.schema.json',
	schemaVersion: 1,
	id,
	date,
	createdAt: now.toISOString().replace(/\.\d{3}Z$/, 'Z'),
	tier: 'full',
	styleGuide: { node: styleNode, link: figma.styleGuide.link },
	source: { path: varsRel, readAt: varsMeta?.readAt ?? null },
	tokens: TOKENS_REL,
	compared: { colors: colorVars.length, styles: fontVars.length },
	items,
	notCompared,
};

mkdirSync(path.join(root, 'docs/reviews'), { recursive: true });
writeFileSync(path.join(root, rel), `${JSON.stringify(report, null, '\t')}\n`);
const check = validateFile(root, rel, 'tokens-drift.schema.json');
if (!check.ok) fail(`${rel} fails its schema: ${check.errors.map((e) => `${e.path} ${e.message}`).join('; ')}`);

console.log(c.bold(`\nToken drift (${colorVars.length} colours, ${fontVars.length} text styles compared)`));
for (const i of items) console.log(`  ${c.yellow(i.change.padEnd(8))} ${i.id}  ${c.dim(i.problem)}`);
if (items.length === 0) ok('Figma and tokens.json agree.');
if (notCompared.length) info(`${notCompared.length} variable${notCompared.length === 1 ? '' : 's'} neither colour nor text style: listed under notCompared, not judged.`);
if (!varsMeta?.complete) warn('The saved variables are marked incomplete: some may be missing.');
ok(rel);
if (items.length) info('Nothing changed. Approve items by id; /theme applies only those (tokensPath <- suggested), then npm run theme.');
