#!/usr/bin/env node
// scripts/theme.mjs
// Turns a client's style guide, captured as docs/style-guide/tokens.json, into
// the project's themed foundation: it regenerates the /* @gen:* */ regions of
// tailwind.config.js, app/globals.css, app/layout.js and data/config/theme.js
// (the /design preview and the email colors) and nothing else. Pure Node, no
// dependencies. Deterministic: same tokens in, same files out, so it is safe to
// re-run.
//
//   npm run theme            apply docs/style-guide/tokens.json
//   npm run theme -- --init  write a blank tokens.json to fill in by hand
//   npm run theme -- --dry-run   show what would change, write nothing (no download)
//
// The /theme skill fills tokens.json from the Figma style guide (or screenshots)
// and pauses for review before this runs. Without Claude: run --init, fill the
// file, run it. Buttons are not generated here: /theme's second step restyles
// components/ui/buttonStyles.js from the style guide (judgment, not a script).
//
// Fixed conversion rules (spec 16 B4, P13), so Figma values go in as Figma
// gives them: px / 16 = rem; line-height px or rem / size = unitless; letter-
// spacing % / 100, px / size px, rem / size rem = em. Fonts: google loads
// through next/font/google; fontshare downloads https://api.fontshare.com/v2/
// fonts/download/<slug> once, unzips it in memory and writes only the WOFF2
// weights and styles the tokens use (app/fonts/<slug>-<weight>[-italic].woff2)
// plus the licence (app/fonts/FFL.txt); nothing else touches disk, and a rerun
// with the files present downloads nothing. local uses files already in
// app/fonts/; other stops and lists the files it needs.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import { readText, writeText, replaceRegion, hasRegion } from './lib/text.mjs';
import { c, step, ok, warn, info, fail } from './lib/args.mjs';
import { normHex, contrast, mix, firstContrasting } from './lib/color.mjs';
import { validateFile } from './lib/validate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = (rel) => path.join(ROOT, rel);
const TOKENS_REL = 'docs/style-guide/tokens.json';
const TOKENS = p(TOKENS_REL);
const FONTS_DIR = p('app/fonts');
const FONTSHARE_URL = (slug) => `https://api.fontshare.com/v2/fonts/download/${slug}`;

const SLOTS = ['primary', 'secondary', 'accent', 'tertiary', 'dark', 'light'];
const CONSTANT_COLORS = [
	"transparent: 'transparent'",
	"current: 'currentColor'",
	"white: '#ffffff'",
	"black: '#000000'",
];
// Classes the starter ships. Every one must be defined or aliased, or
// components that use it render unstyled.
const STARTER_CLASSES = [
	'hero-title',
	'text-overline',
	'text-subheading',
	'text-paragraph',
	'text-caption',
	'text-button',
];
const FALLBACK_STACK = {
	sans: '...fontFamily.sans',
	serif: '...fontFamily.serif',
	mono: '...fontFamily.mono',
};

const args = process.argv.slice(2);
const DRY = args.includes('--dry-run');

guardStarter();

if (args.includes('--init')) {
	initTokens();
	process.exit(0);
}

// ── Load + validate ─────────────────────────────────────────────────────────
if (!existsSync(TOKENS)) {
	fail(
		`No tokens file at docs/style-guide/tokens.json.\n  Run: npm run theme -- --init   then fill it in (or let /theme read the screenshots).`,
	);
}

let tokens;
try {
	tokens = JSON.parse(readFileSync(TOKENS, 'utf8'));
} catch (e) {
	fail(`tokens.json is not valid JSON: ${e.message}`);
}

const flags = [];

// Validation and generation run after all helpers are defined (see the bottom
// of the file).

// ════════════════════════════════════════════════════════════════════════════

// The starter's spacing scale: quarter-rem steps 0-12 (tailwind.config.js).
const BASE_SPACING = new Set(Array.from({ length: 49 }, (_, i) => String(i / 4)));
// Names Tailwind already gives a meaning in spacing-based utilities.
const RESERVED_SPACING = new Set(['px', 'auto', 'full', 'screen', 'min', 'max', 'fit', 'svh', 'dvh', 'lvh']);

// Rules the schema can't express.
function validate(t, out) {
	for (const [key, value] of Object.entries(t.spacing || {})) {
		const r = remOf(value);
		if (RESERVED_SPACING.has(key)) out.push(`spacing.${key}: "${key}" already means something in Tailwind. Pick another name.`);
		else if (/^[0-9.]+$/.test(key)) {
			if (Number(key) !== r) {
				out.push(`spacing.${key} is ${value} (${r}rem). A numeric key means that many rem here (w-10 is 10rem = 160px), never another value: give it a name (section, gutter) instead.`);
			} else if (BASE_SPACING.has(String(Number(key)))) {
				out.push(`spacing.${key} is already in the starter's scale. Drop it from tokens.json.`);
			}
		}
	}
	// Every starter class defined or aliased (warn, not fatal).
	const defined = new Set(Object.keys(t.styles || {}));
	const aliased = new Set(Object.keys(t.aliases || {}));
	for (const cls of STARTER_CLASSES) {
		if (!defined.has(cls) && !aliased.has(cls)) {
			flags.push(`${c.red('.' + cls)} is neither a style nor an alias. Components using it will render unstyled. Add it to "aliases" in tokens.json.`);
		}
	}
	for (const [from, to] of Object.entries(t.aliases || {})) {
		if (!defined.has(to)) out.push(`alias ${from} -> ${to}, but ${to} is not a defined style`);
	}
}

// Length helpers. Guide values come as px (Figma) or rem: px / 16 = rem.
function remOf(v) {
	const s = String(v).trim();
	const n = parseFloat(s);
	return s.endsWith('px') ? round(n / 16, 4) : n;
}
const remStr = (v) => (remOf(v) === 0 ? '0' : `${remOf(v)}rem`);
function round(n, d = 3) {
	return parseFloat(n.toFixed(d));
}

// Line height as a unitless ratio: 120% -> 1.2, 48px on a 40px size -> 1.2.
function lineHeight(v, size) {
	if (typeof v === 'number') return String(v);
	const s = String(v).trim();
	if (s === 'normal') return 'normal';
	if (s.endsWith('%')) return String(round(parseFloat(s) / 100, 3));
	if (s.endsWith('px') || s.endsWith('rem')) return String(round(remOf(s) / remOf(size), 3));
	return s;
}

// Letter-spacing in em: -2% -> -0.02em, 0.5px on 14px -> 0.036em.
function letterSpacing(v, size) {
	const s = String(v).trim();
	const n = parseFloat(s);
	let em;
	if (s.endsWith('%')) em = n / 100;
	else if (s.endsWith('px') || s.endsWith('rem')) em = remOf(s) / remOf(size);
	else em = n; // em
	em = round(em, 3);
	return em === 0 ? '0' : `${em}em`;
}

// font-style / text-transform declarations for one style (h1-h6 included).
function styleDecls(style) {
	const out = [];
	if (style.letterSpacing != null) out.push(`letter-spacing: ${letterSpacing(style.letterSpacing, style.size)};`);
	if (style.fontStyle) out.push(`font-style: ${style.fontStyle};`);
	const transform = style.textTransform || (style.uppercase ? 'uppercase' : null);
	if (transform) out.push(`text-transform: ${transform};`);
	return out;
}

// Fluid min ratio: headings taper (bigger = more shrink), body barely moves.
function minRatio(key) {
	if (/^h[1-6]$/.test(key)) return { h1: 0.55, h2: 0.58, h3: 0.62, h4: 0.66, h5: 0.7, h6: 0.72 }[key];
	if (key === 'hero-title') return 0.5;
	return 0.9; // body / UI utilities
}
function prefFactor(key) {
	return /^h[1-6]$/.test(key) || key === 'hero-title' ? 1.5 : 1.3;
}

function clampFor(key, style) {
	const max = remOf(style.size);
	const min = style.min != null ? remOf(style.min) : round(max * minRatio(key));
	if (min >= max) return `${max}rem`; // no range needed
	const pref = round(max * prefFactor(key), 2);
	if (style.min == null && /^h[1-6]$|hero-title/.test(key)) {
		flags.push(`${key}: fluid min set to ${min}rem (max ${max}rem). Override with "min" in tokens.json if you want a different floor.`);
	}
	return `clamp(${min}rem, ${pref}vw, ${max}rem)`;
}

// Which font variable a style uses. Single font: always --font-heading. Split:
// headings + hero-title on --font-heading, body/UI on --font-body, unless the
// style names one.
function fontVarFor(key, t) {
	const split = !!(t.fonts.body && t.fonts.body.family);
	if (!split) return 'var(--font-heading)';
	const named = t.styles[key]?.font;
	if (named === 'heading') return 'var(--font-heading)';
	if (named === 'body') return 'var(--font-body)';
	return /^h[1-6]$/.test(key) || key === 'hero-title' ? 'var(--font-heading)' : 'var(--font-body)';
}

function genColors(t) {
	const lines = SLOTS.map((s) => `\t\t\t${s}: '${t.colors[s].hex}', // ${t.colors[s].name || s}`);
	for (const con of CONSTANT_COLORS) lines.push(`\t\t\t${con},`);
	flags.push(`Slot mapping: ${SLOTS.map((s) => `${s}=${t.colors[s].name || t.colors[s].hex}`).join(', ')}`);
	return lines.join('\n');
}

function genFontFamily(t) {
	const split = !!(t.fonts.body && t.fonts.body.family);
	const hf = FALLBACK_STACK[t.fonts.heading.fallback] || FALLBACK_STACK.sans;
	if (!split) {
		flags.push(`Single-font mode: ${t.fonts.heading.family} everywhere.`);
		return `\t\t\tdefault: ['var(--font-heading)', ${hf}],`;
	}
	const bf = FALLBACK_STACK[t.fonts.body.fallback] || FALLBACK_STACK.sans;
	flags.push(`Split-font mode: headings ${t.fonts.heading.family}, body ${t.fonts.body.family}.`);
	return (
		`\t\t\tdefault: ['var(--font-body)', ${bf}],\n` +
		`\t\t\theading: ['var(--font-heading)', ${hf}],`
	);
}

function genRadius(t) {
	return [`\t\t\tnone: '0',`, `\t\t\tDEFAULT: '${remStr(t.radius)}',`, `\t\t\tfull: '9999px',`].join('\n');
}

// Added spacing keys (extend.spacing): sizes that repeat in the design and are
// not a quarter-rem step. Numeric keys sort first, then names, so the output is
// stable whatever order tokens.json lists them in.
function genSpacingExtra(t) {
	const entries = Object.entries(t.spacing || {}).sort(([a], [b]) => {
		const na = /^[0-9.]+$/.test(a), nb = /^[0-9.]+$/.test(b);
		if (na && nb) return Number(a) - Number(b);
		if (na !== nb) return na ? -1 : 1;
		return a.localeCompare(b);
	});
	if (entries.length) flags.push(`Added spacing keys: ${entries.map(([k, v]) => `${k} = ${remStr(v)}`).join(', ')}.`);
	return entries.map(([k, v]) => `\t\t\t\t${/^[a-z][a-z0-9]*$/.test(k) ? k : `'${k}'`}: '${remStr(v)}',`).join('\n');
}

// Named aspect ratios (extend.aspectRatio): aspect-<name>.
function genAspectRatio(t) {
	const entries = Object.entries(t.aspectRatios || {}).sort(([a], [b]) => a.localeCompare(b));
	if (entries.length) flags.push(`Aspect ratios: ${entries.map(([k, v]) => `aspect-${k} = ${v}`).join(', ')}.`);
	return entries.map(([k, v]) => `\t\t\t\t${/^[a-z][a-z0-9]*$/.test(k) ? k : `'${k}'`}: '${v}',`).join('\n');
}

// Light or dark site (spec 16 B5): tokens.siteTheme, 'light' when absent.
const siteMode = (t) => (t.siteTheme === 'dark' ? 'dark' : 'light');

// Body text colour: tokens.bodyColor, else dark text on a light site, light on a dark one.
const bodySlot = (t) => t.bodyColor || (siteMode(t) === 'dark' ? 'light' : 'dark');

function genThemeColors(t) {
	const bg = siteMode(t); // the page background slot: light or dark
	const body = bodySlot(t);
	flags.push(
		`--heading-color = ${t.headingColor}, --body-color = ${body}${t.bodyColor ? '' : ' (from siteTheme)'}, --accent-color = ${t.accentColor}, --site-bg = ${bg} (siteTheme ${siteMode(t)}).`,
	);
	for (const [what, slot, field] of [
		['Heading color', t.headingColor, 'headingColor'],
		['Body color', body, 'bodyColor'],
	]) {
		const ratio = contrast(normHex(t.colors[slot].hex), normHex(t.colors[bg].hex));
		if (ratio < 4.5) {
			flags.push(`${c.red(what)} ${slot} on the ${bg} page background is ${ratio.toFixed(2)}:1, below 4.5:1. Check ${field} and siteTheme in tokens.json.`);
		}
	}
	return (
		`\t--heading-color: theme('colors.${t.headingColor}');\n` +
		`\t--body-color: theme('colors.${body}');\n` +
		`\t--accent-color: theme('colors.${t.accentColor}');\n` +
		`\t--site-bg: theme('colors.${bg}');`
	);
}

// data/config/theme.js siteTheme.mode: navigation, mobile panel, siteTone read it.
function genSiteTheme(t) {
	return `\tmode: '${siteMode(t)}',`;
}

function genHeadings(t) {
	const present = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].filter((h) => t.styles[h]);
	const out = [];
	// Shared rule: color, family, text-flow. Weight + tracking are per-level.
	out.push(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((h) => `\t${h}`).join(',\n') + ' {');
	out.push(`\t\tcolor: var(--heading-color);`);
	out.push(`\t\tfont-family: var(--font-heading);`);
	out.push('');
	out.push(`\t\torphans: 2;`);
	out.push(`\t\twidows: 2;`);
	out.push(`\t\tword-break: normal;`);
	out.push(`\t\toverflow-wrap: break-word;`);
	out.push(`\t\ttext-wrap: pretty;`);
	out.push(`\t}`);
	for (const h of present) {
		const s = t.styles[h];
		out.push('');
		out.push(`\t${h} {`);
		out.push(`\t\tfont-size: ${clampFor(h, s)};`);
		out.push(`\t\tline-height: ${lineHeight(s.lineHeight, s.size)};`);
		out.push(`\t\tfont-weight: ${s.weight};`);
		for (const d of styleDecls(s)) out.push(`\t\t${d}`);
		out.push(`\t}`);
	}
	return out.join('\n');
}

function componentKeys(t) {
	// hero-title first, then the rest in tokens order, then aliases.
	const keys = Object.keys(t.styles).filter((k) => !/^h[1-6]$/.test(k));
	keys.sort((a, b) => (a === 'hero-title' ? -1 : b === 'hero-title' ? 1 : 0));
	return keys;
}

function ruleBody(key, style, t, { heroFlow = false } = {}) {
	const out = [];
	// Paragraph and caption classes are body text (spec 16 B18); everything else
	// follows the heading colour.
	out.push(`\t\tcolor: var(${/^text-(paragraph|caption)(-|$)/.test(key) ? '--body-color' : '--heading-color'});`);
	out.push(`\t\tfont-family: ${fontVarFor(key, t)};`);
	out.push(`\t\tfont-size: ${clampFor(key, style)};`);
	out.push(`\t\tfont-weight: ${style.weight};`);
	out.push(`\t\tline-height: ${lineHeight(style.lineHeight, style.size)};`);
	for (const d of styleDecls(style)) out.push(`\t\t${d}`);
	if (heroFlow) {
		out.push('');
		out.push(`\t\torphans: 2;`);
		out.push(`\t\twidows: 2;`);
		out.push(`\t\tword-break: normal;`);
		out.push(`\t\toverflow-wrap: break-word;`);
		out.push(`\t\ttext-wrap: pretty;`);
	}
	return out.join('\n');
}

function genTextClasses(t) {
	const blocks = [];
	for (const key of componentKeys(t)) {
		const s = t.styles[key];
		blocks.push(`\t.${key} {\n${ruleBody(key, s, t, { heroFlow: key === 'hero-title' })}\n\t}`);
	}
	// Starter aliases: duplicate the target's declarations under the old name.
	for (const [from, to] of Object.entries(t.aliases || {})) {
		const s = t.styles[to];
		blocks.push(
			`\t/* starter alias -> .${to}; delete if unused */\n` +
				`\t.${from} {\n${ruleBody(from, s, t, { heroFlow: from === 'hero-title' })}\n\t}`,
		);
		flags.push(`.${from} kept as a starter alias of .${to}.`);
	}
	// Size classes (spec 16 S12): an element's outline level and its look can
	// differ, e.g. <h2 className="text-h3">: the right outline for SEO and WCAG,
	// Figma's size. Size and line height only; weight, tracking and case stay
	// with the element's own level.
	const sized = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].filter((h) => t.styles[h]);
	if (sized.length) {
		blocks.push(
			`\t/* .text-h1 ... .text-h6: a heading's size on any element (<h2 className="text-h3">) */\n` +
				sized
					.map((h) => {
						const s = t.styles[h];
						return `\t.text-${h} {\n\t\tfont-size: ${clampFor(h, s)};\n\t\tline-height: ${lineHeight(s.lineHeight, s.size)};\n\t}`;
					})
					.join('\n\n'),
		);
	}
	return blocks.join('\n\n');
}

function genFontImport(t) {
	const split = !!(t.fonts.body && t.fonts.body.family);
	const faces = [['heading', t.fonts.heading, '--font-heading']];
	if (split) faces.push(['body', t.fonts.body, '--font-body']);

	const localImports = [];
	const googleFamilies = [];
	const consts = [];
	const varNames = [];

	for (const [role, font, cssVar] of faces) {
		const varName = role === 'heading' ? 'headingFont' : 'bodyFont';
		varNames.push(`${varName}.variable`);
		if (font.source === 'local' || font.source === 'fontshare') {
			const list = font.source === 'fontshare' ? fontshareFiles.get(role) : font.files;
			const files = list.map(
				(f) => `\t\t{ path: './fonts/${f.file}', weight: '${f.weight || '400'}', style: '${f.style || 'normal'}' }`,
			);
			localImports.push(`import localFont from 'next/font/local';`);
			consts.push(
				`const ${varName} = localFont({\n` +
					`\tsrc: [\n${files.join(',\n')},\n\t],\n` +
					`\tdisplay: 'swap',\n\tvariable: '${cssVar}',\n});`,
			);
			if (font.source === 'local') {
				const missing = list.filter((f) => !existsSync(path.join(FONTS_DIR, f.file))).map((f) => f.file);
				flags.push(
					`${font.family} is self-hosted from app/fonts/${missing.length ? `: ${c.red(`missing ${missing.join(', ')}`)} (the build fails until they are there)` : ''}. Check the licence for client use.`,
				);
			}
		} else {
			const needed = neededFaces(t, role, split);
			const weights = font.weights || [...new Set(needed.map((f) => f.weight))].sort();
			const italic = font.italic || needed.some((f) => f.style === 'italic');
			const styleProp = italic ? `\n\tstyle: ['normal', 'italic'],` : '';
			googleFamilies.push([font.family, varName, cssVar, weights, styleProp]);
		}
	}

	const lines = [];
	// Google imports: one `import { Fam } from 'next/font/google'` per family.
	for (const [family, , , ,] of googleFamilies) {
		lines.push(`import { ${jsFont(family)} } from 'next/font/google';`);
	}
	for (const imp of [...new Set(localImports)]) lines.push(imp);
	lines.push('');
	for (const [family, varName, cssVar, weights, styleProp] of googleFamilies) {
		lines.push(
			`const ${varName} = ${jsFont(family)}({\n` +
				`\tsubsets: ['latin'],\n` +
				`\tweight: [${weights.map((w) => `'${w}'`).join(', ')}],${styleProp}\n` +
				`\tdisplay: 'swap',\n\tvariable: '${cssVar}',\n});`,
		);
	}
	for (const con of consts) lines.push(con);
	lines.push('');
	if (varNames.length > 1) {
		// Split font: a template string joining both variables with a space.
		lines.push('const fontVars = `' + varNames.map((v) => '${' + v + '}').join(' ') + '`;');
	} else {
		lines.push(`const fontVars = ${varNames[0]};`);
	}
	return lines.join('\n');
}

// next/font/google export name is the family with spaces as underscores.
const jsFont = (family) => family.replace(/\s+/g, '_');

// The weight + style pairs one face has to load: every style that uses it
// (h1-h6 always use the heading face), or the pinned weights.
function neededFaces(t, role, split) {
	const font = t.fonts[role];
	const seen = new Map();
	for (const [key, s] of Object.entries(t.styles)) {
		const usesHeading = /^h[1-6]$/.test(key) || fontVarFor(key, t) === 'var(--font-heading)';
		const forThis = !split || (role === 'heading' ? usesHeading : !usesHeading);
		if (!forThis) continue;
		const style = s.fontStyle === 'italic' ? 'italic' : 'normal';
		const weight = String(s.weight);
		if (font.weights && !font.weights.includes(weight)) continue;
		seen.set(`${weight}-${style}`, { weight, style });
	}
	for (const w of font.weights || []) if (![...seen.values()].some((f) => f.weight === w)) seen.set(`${w}-normal`, { weight: w, style: 'normal' });
	// Faces used outside the type styles (a button's hover in 600 italic).
	for (const face of font.extraFaces || []) {
		const [weight, style] = face.split(' ');
		seen.set(`${weight}-${style}`, { weight, style });
	}
	if (!seen.size) seen.set('400-normal', { weight: '400', style: 'normal' });
	return [...seen.values()].sort((a, b) => a.weight.localeCompare(b.weight) || a.style.localeCompare(b.style));
}

// ── Fonts that are not on Google ────────────────────────────────────────────
// fontshare: app/fonts/<slug>-<weight>[-italic].woff2, named by this fixed
// rule so a rerun can see what is already there. other: stop with the list.
const fontshareFiles = new Map();
const fontFile = (slug, f) => `${slug}-${f.weight}${f.style === 'italic' ? '-italic' : ''}.woff2`;
const WEIGHT_NAMES = {
	thin: '100', hairline: '100', extralight: '200', ultralight: '200', light: '300',
	'': '400', regular: '400', normal: '400', book: '400', medium: '500',
	semibold: '600', demibold: '600', bold: '700', extrabold: '800', ultrabold: '800',
	black: '900', heavy: '900',
};

async function prepareFonts(t) {
	const split = !!(t.fonts.body && t.fonts.body.family);
	const faces = [['heading', t.fonts.heading]];
	if (split) faces.push(['body', t.fonts.body]);
	for (const [role, font] of faces) {
		const needed = neededFaces(t, role, split);
		const label = needed.map((f) => `${f.weight}${f.style === 'italic' ? ' italic' : ''}`).join(', ');
		if (font.source === 'other') {
			fail(
				`${font.family} (${role}) is not on Google or Fontshare${font.note ? ` (${font.note})` : ''}. npm run theme needs these WOFF2 files in app/fonts/:\n` +
					needed.map((f) => `  - ${font.family} ${f.weight} ${f.style}  ->  e.g. app/fonts/${fontFile(slugify(font.family), f)}`).join('\n') +
					`\n  plus the font's licence. Then set "source": "local" with a "files" list in tokens.json and run npm run theme again.`,
			);
		}
		if (font.source !== 'fontshare') continue;
		const files = needed.map((f) => ({ ...f, file: fontFile(font.slug, f) }));
		fontshareFiles.set(role, files);
		const missing = files.filter((f) => !existsSync(path.join(FONTS_DIR, f.file)));
		const licence = existsSync(path.join(FONTS_DIR, 'FFL.txt'));
		if (!missing.length && licence) {
			ok(`${font.family}: ${label} already in app/fonts/, nothing downloaded`);
			continue;
		}
		if (DRY) {
			info(`would download ${FONTSHARE_URL(font.slug)} and write ${[...missing.map((f) => f.file), ...(licence ? [] : ['FFL.txt'])].join(', ')} to app/fonts/`);
			continue;
		}
		info(`downloading ${FONTSHARE_URL(font.slug)}`);
		let zip;
		try {
			const res = await fetch(FONTSHARE_URL(font.slug));
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			zip = Buffer.from(await res.arrayBuffer());
		} catch (e) {
			fail(`Fontshare download failed for "${font.slug}" (${e.message}). Check the slug at https://www.fontshare.com/fonts/${font.slug}.`);
		}
		const entries = readZip(zip);
		const woff2 = new Map();
		for (const e of entries) {
			const base = e.name.split('/').pop();
			if (!/\.woff2$/i.test(base) || /variable/i.test(base)) continue;
			const styleName = base.replace(/\.woff2$/i, '').split('-').pop().toLowerCase();
			const italic = styleName.endsWith('italic');
			const weight = WEIGHT_NAMES[styleName.replace(/italic$/, '')];
			if (!weight) continue;
			const key = `${weight}-${italic ? 'italic' : 'normal'}`;
			if (!woff2.has(key)) woff2.set(key, e);
		}
		const absent = missing.filter((f) => !woff2.has(`${f.weight}-${f.style}`));
		if (absent.length) {
			fail(
				`${font.family} on Fontshare has no WOFF2 for ${absent.map((f) => `${f.weight} ${f.style}`).join(', ')}.\n  In the download: ${[...woff2.keys()].sort().join(', ') || 'no WOFF2 files'}. Check the weights in tokens.json against the guide.`,
			);
		}
		mkdirSync(FONTS_DIR, { recursive: true });
		for (const f of missing) {
			writeFileSync(path.join(FONTS_DIR, f.file), unzipEntry(zip, woff2.get(`${f.weight}-${f.style}`)));
			ok(`wrote app/fonts/${f.file}`);
		}
		if (!licence) {
			const lic = entries.find((e) => /(^|\/)FFL\.txt$/i.test(e.name));
			if (lic) {
				writeFileSync(path.join(FONTS_DIR, 'FFL.txt'), unzipEntry(zip, lic));
				ok('wrote app/fonts/FFL.txt (the Fontshare licence)');
			} else {
				warn(`no FFL.txt in the ${font.slug} download: get the licence from fontshare.com and put it in app/fonts/.`);
			}
		}
		flags.push(`${font.family} from Fontshare: ${label} in app/fonts/ with FFL.txt (free for commercial use under the ITF Free Font License; note it in the hand-off).`);
	}
}

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Minimal ZIP reader (stored and deflate), from the central directory, so the
// download never needs a temp file or a shell tool.
function readZip(buf) {
	let eocd = -1;
	for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
		if (buf.readUInt32LE(i) === 0x06054b50) {
			eocd = i;
			break;
		}
	}
	if (eocd < 0) fail('The Fontshare download is not a zip file.');
	const count = buf.readUInt16LE(eocd + 10);
	let at = buf.readUInt32LE(eocd + 16);
	const out = [];
	for (let n = 0; n < count; n++) {
		if (buf.readUInt32LE(at) !== 0x02014b50) fail('The Fontshare zip has a broken central directory.');
		const method = buf.readUInt16LE(at + 10);
		const size = buf.readUInt32LE(at + 20);
		const nameLen = buf.readUInt16LE(at + 28);
		const extraLen = buf.readUInt16LE(at + 30);
		const commentLen = buf.readUInt16LE(at + 32);
		const offset = buf.readUInt32LE(at + 42);
		const name = buf.toString('utf8', at + 46, at + 46 + nameLen);
		out.push({ name, method, size, offset });
		at += 46 + nameLen + extraLen + commentLen;
	}
	return out;
}

function unzipEntry(buf, e) {
	const start = e.offset + 30 + buf.readUInt16LE(e.offset + 26) + buf.readUInt16LE(e.offset + 28);
	const data = buf.subarray(start, start + e.size);
	if (e.method === 0) return data;
	if (e.method === 8) return inflateRawSync(data);
	fail(`Unsupported zip compression (${e.method}) for ${e.name}.`);
}

function genThemePreview(t) {
	const colors = SLOTS.map(
		(s) => `\t\t{ name: ${js(t.colors[s].name || cap(s))}, slot: '${s}' }`,
	);
	const order = [
		...['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
		...componentKeys(t),
	].filter((k) => t.styles[k]);
	// hero-title shown with the headings if present.
	const ordered = [];
	if (t.styles['hero-title']) ordered.push('hero-title');
	for (const k of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']) if (t.styles[k]) ordered.push(k);
	for (const k of componentKeys(t)) if (k !== 'hero-title') ordered.push(k);

	const typ = ordered.map((k) => {
		const s = t.styles[k];
		const label = s.guideName || previewLabel(k);
		const tag = /^h[1-6]$/.test(k) ? k : k === 'hero-title' ? 'h1' : 'p';
		const className = /^h[1-6]$/.test(k) ? 'null' : `'${k}'`;
		return `\t\t{ label: ${js(label)}, tag: '${tag}', className: ${className}, sample: ${js(sampleFor(k, label))} }`;
	});
	return `\tcolors: [\n${colors.join(',\n')},\n\t],\n\ttypography: [\n${typ.join(',\n')},\n\t],`;
}

// Notification + auto-response email colors (data/config/contact.js reads
// them). Email clients can't load the site's CSS, so the hexes are written out.
// The accent sits under white button text, so it is the first of the guide's
// accent color, primary, heading color with at least 4.5:1 against white.
function genEmailColors(t) {
	const hex = (slot) => normHex(t.colors[slot].hex);
	const background = hex('light');
	const text = hex(t.headingColor);
	const candidates = [t.accentColor, 'primary', t.headingColor].map((name) => ({ name, hex: hex(name) }));
	const accentSlot = firstContrasting(candidates, '#ffffff', 4.5)?.name || t.headingColor;
	const accent = hex(accentSlot);
	const surface = mix(background, accent, 0.06);
	const textMuted = mix(text, background, 0.35);
	flags.push(`Email colors: accent = ${accentSlot} (${accent}), background = light, text = ${t.headingColor}.`);
	if (contrast(text, background) < 4.5) {
		flags.push(`${c.red('Email text')} ${text} on ${background} is below 4.5:1. Edit emailColors in data/config/theme.js by hand.`);
	}
	return [
		`\tbackground: '${background}', // page and section background (light)`,
		`\tsurface: '${surface}', // "Submission Details" box`,
		`\taccent: '${accent}', // top bar, eyebrow, buttons, textarea border (${accentSlot})`,
		`\ttext: '${text}', // body text (${t.headingColor})`,
		`\ttextMuted: '${textMuted}', // "Not provided"`,
	].join('\n');
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const js = (s) => JSON.stringify(s);
function previewLabel(k) {
	if (k === 'hero-title') return 'Hero Title';
	if (/^h[1-6]$/.test(k)) return k.toUpperCase();
	return k.replace(/^text-/, '').split('-').map(cap).join(' ');
}
function sampleFor(k, label) {
	if (k === 'hero-title') return 'Hero Title';
	if (/^h[1-6]$/.test(k)) return `Heading ${k.slice(1)}`;
	if (/button/.test(k)) return 'BUTTON TEXT';
	if (/overline/.test(k)) return 'OVERLINE TEXT';
	if (/caption/.test(k)) return 'This is caption text for small details';
	if (/subheading|callout|quote/.test(k)) return 'This is a subheading for additional context';
	if (/paragraph/.test(k)) return 'This is body text for longer paragraphs and general content, designed for comfortable reading at various screen sizes.';
	return label;
}

function initTokens() {
	const dir = path.dirname(TOKENS);
	if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
	if (existsSync(TOKENS)) fail('docs/style-guide/tokens.json already exists. Edit it, or delete it first.');
	const blank = {
		schemaVersion: 1,
		readFrom: 'hand',
		colors: Object.fromEntries(SLOTS.map((s) => [s, { name: '', hex: '#000000' }])),
		headingColor: 'dark',
		bodyColor: 'dark',
		accentColor: 'secondary',
		siteTheme: 'light',
		fonts: {
			heading: { family: '', source: 'google', fallback: 'sans', italic: false },
			body: null,
		},
		radius: '8px',
		spacing: {},
		aspectRatios: {},
		styles: {
			h1: { guideName: 'H1', size: '96px', weight: 600, lineHeight: '100%', letterSpacing: '-2%' },
			'text-paragraph': { guideName: 'Paragraph', size: '20px', weight: 400, lineHeight: '150%' },
			'text-button': { guideName: 'Button', size: '16px', weight: 600, lineHeight: 'normal' },
		},
		aliases: {},
	};
	writeFileSync(TOKENS, JSON.stringify(blank, null, 2) + '\n');
	ok(`wrote ${path.relative(ROOT, TOKENS)}`);
	info('Fill in the six colors, fonts, radius and every guide type style (px as Figma gives them, or rem), then: npm run theme');
	info('Shape: docs/schemas/tokens.schema.json');
}

// ── Run ─────────────────────────────────────────────────────────────────────
function apply() {
	const edits = [
		['tailwind.config.js', 'colors', genColors(tokens)],
		['tailwind.config.js', 'fontFamily', genFontFamily(tokens)],
		['tailwind.config.js', 'borderRadius', genRadius(tokens)],
		// Optional: projects made before 1.8.0 have no spacing / aspect-ratio regions.
		['tailwind.config.js', 'spacingExtra', genSpacingExtra(tokens), { optional: true, needed: Object.keys(tokens.spacing || {}).length > 0 }],
		['tailwind.config.js', 'aspectRatio', genAspectRatio(tokens), { optional: true, needed: Object.keys(tokens.aspectRatios || {}).length > 0 }],
		['app/globals.css', 'themeColors', genThemeColors(tokens)],
		['app/globals.css', 'headings', genHeadings(tokens)],
		['app/globals.css', 'textClasses', genTextClasses(tokens)],
		['app/layout.js', 'fontImport', genFontImport(tokens)],
		['data/config/theme.js', 'themePreview', genThemePreview(tokens)],
		// Optional: projects made before 1.8.0 have no siteTheme region (a dark site needs it).
		['data/config/theme.js', 'siteTheme', genSiteTheme(tokens), { optional: true, needed: siteMode(tokens) === 'dark' }],
		// Optional: projects made before 1.7.2 have no emailColors region.
		['data/config/theme.js', 'emailColors', genEmailColors(tokens), { optional: true }],
	];

	step('theme', DRY ? 'Dry run: nothing is written.' : 'Applying docs/style-guide/tokens.json');

	const byFile = new Map();
	for (const [file, region, body, opts = {}] of edits) {
		if (!byFile.has(file)) byFile.set(file, readText(p(file)));
		const current = byFile.get(file);
		if (!hasRegion(current.text, region) && opts.optional) {
			if (opts.needed === false) continue;
			const lost = opts.needed ? c.red(' tokens.json has values for it that are NOT applied.') : '';
			warn(`${file}: no /* @gen:${region} */ region, skipped.${lost} Copy the region from the starter's ${file} to get it.`);
			continue;
		}
		if (!hasRegion(current.text, region)) {
			fail(`${file}: missing /* @gen:${region} */ markers. Was it hand-edited? Restore them or re-clone the file from the starter.`);
		}
		byFile.set(file, { ...current, text: replaceRegion(current.text, region, body) });
	}

	// Projects made before 1.8.0 paint the body with @apply bg-light, not --site-bg.
	if (siteMode(tokens) === 'dark' && !/background-color:\s*var\(--site-bg\)/.test(byFile.get('app/globals.css').text)) {
		warn(`app/globals.css: the body rule doesn't use var(--site-bg), so the dark page background is NOT applied. Copy the starter's body rule.`);
	}
	if (!/color:\s*var\(--body-color\)/.test(byFile.get('app/globals.css').text)) {
		warn(`app/globals.css: the body rule doesn't use var(--body-color), so body text doesn't take the body colour. Copy the starter's body rule.`);
	}

	for (const [file, { text, eol }] of byFile) {
		if (DRY) info(`would update ${file}`);
		else {
			writeText(p(file), text, eol);
			ok(`updated ${file}`);
		}
	}

	console.log(`\n${c.bold('Check these:')}`);
	for (const f of new Set(flags)) console.log(`  ${c.yellow('•')} ${f}`);
	const colourNote = {
		figma: 'Colors came from the Figma style guide exactly: check the slot mapping, not the hexes.',
		hand: 'Colors were typed in by hand: confirm the six hexes.',
	}[tokens.readFrom] || 'Colors were read off a screenshot: confirm the six hexes.';
	console.log(`\n${c.dim(colourNote)}\n${c.dim('Then rebuild and open')} http://localhost:3000/design`);
}

function guardStarter() {
	try {
		const pkg = JSON.parse(readFileSync(p('package.json'), 'utf8'));
		if (pkg.name === 'latz-starter') fail('theme is for client projects. This is the starter.');
	} catch (e) {
		if (/starter/.test(e.message)) throw e;
	}
}

// ── Validate, fetch fonts, generate ─────────────────────────────────────────
const schemaResult = validateFile(ROOT, TOKENS_REL, 'tokens.schema.json');
if (!schemaResult.ok) {
	// The same lines npm run validate prints: file, field path, problem.
	fail(`tokens.json does not match docs/schemas/tokens.schema.json:\n${schemaResult.errors.map((e) => `  ${TOKENS_REL}: ${c.bold(e.path)} ${e.message}`).join('\n')}`);
}
const problems = [];
validate(tokens, problems);
if (problems.length) {
	fail(`tokens.json has problems:\n${problems.map((x) => `  - ${x}`).join('\n')}`);
}
await prepareFonts(tokens);
apply();
