#!/usr/bin/env node
// scripts/icons.mjs  (npm run icons)
// The favicon set and the Studio logo from the client's square brand mark
// (spec 16 F28, F13): one mark feeds both.
//
//   public/images/logos/brand-mark.png (or .svg)  →  app/favicon.ico  (16, 32, 48)
//                                                    app/icon.png     (512)
//                                                    app/apple-icon.png (180)
//                                                    public/cms/client-logo.png (128, rounded)
//
// The source is the square brand mark (icon only, never the wordmark: Studio
// shows its logo at 25 × 25), at least 512 px, on a transparent or a solid
// background. Next serves the three app/ files itself (file-based metadata);
// no `icons` key in any layout.
//
// The tile (scripts/lib/brandTile.mjs) goes into client-logo.png (rounded
// corners) and apple-icon.png (square: iOS rounds it and shows transparency as
// black). A transparent mark is centred on the first theme colour
// (docs/style-guide/tokens.json) with 3:1 against it, else white or the dark
// slot; a mark on a solid background is used as is. favicon.ico and icon.png
// are the mark unchanged. While sanity/branding.js still points logoUrl at the
// placeholder client-logo.svg, it is pointed at the PNG.
//
// Idempotent: a file whose bytes would not change is left alone.
//
//   npm run icons
//   npm run icons -- --src public/images/logos/other-mark.svg
//
// sharp comes with Next (its image optimizer); no extra package.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, c, ok, info, warn, fail } from './lib/args.mjs';
import { analyseMark, pickTileColour, brandTile } from './lib/brandTile.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (rel) => path.join(ROOT, rel);
const DEFAULT_SOURCES = ['public/images/logos/brand-mark.png', 'public/images/logos/brand-mark.svg'];
const ICO_SIZES = [16, 32, 48];
const STUDIO_LOGO = 'public/cms/client-logo.png';
const STUDIO_SIZE = 128; // shown at 25 × 25: sharp on any screen density
const STUDIO_RADIUS = 24; // same corner as the placeholder (12 of 64)
const APPLE_SIZE = 180;
const TOKENS = 'docs/style-guide/tokens.json';
const BRANDING = 'sanity/branding.js';
const PLACEHOLDER_URL = "logoUrl: '/cms/client-logo.svg'";

const args = parseArgs(process.argv.slice(2));

try {
	const pkg = JSON.parse(readFileSync(P('package.json'), 'utf8'));
	if (pkg.name === 'latz-starter') fail('icons is for client projects. This is the starter.');
} catch (e) {
	if (/starter/.test(e.message)) throw e;
}

const src = typeof args.src === 'string' ? args.src : DEFAULT_SOURCES.find((f) => existsSync(P(f)));
if (!src || !existsSync(P(src))) {
	fail(`No brand mark found. Save the square mark (icon only, no wordmark) as ${DEFAULT_SOURCES[0]}, or pass --src <path>.`);
}

let sharp;
try {
	sharp = (await import('sharp')).default;
} catch {
	fail("sharp didn't load. It comes with Next: run npm install, then try again.");
}

const input = readFileSync(P(src));
const meta = await sharp(input).metadata();
if (!meta.width || !meta.height) fail(`${src} is not an image sharp can read.`);
if (Math.abs(meta.width - meta.height) / Math.max(meta.width, meta.height) > 0.02) {
	fail(`${src} is ${meta.width}x${meta.height}: it must be square (the mark, not the wordmark). Crop it square and run again.`);
}
if (meta.format !== 'svg' && meta.width < 512) warn(`${src} is ${meta.width}px: 512px or more keeps icon.png sharp.`);

const png = (size, flatten) => {
	let img = sharp(input, { density: 384 }).resize(size, size, { fit: 'cover' });
	if (flatten) img = img.flatten({ background: flatten });
	return img.png({ compressionLevel: 9 }).toBuffer();
};

// The tile behind the mark: only for a transparent mark.
const { transparent, markHex, lums } = await analyseMark(sharp, input);
let background = null;
let tileNote;
if (transparent) {
	const tokens = existsSync(P(TOKENS)) ? JSON.parse(readFileSync(P(TOKENS), 'utf8')) : null;
	const col = (slot) => (tokens?.colors?.[slot]?.hex ? { name: slot, hex: tokens.colors[slot].hex } : null);
	const order = [...new Set(['primary', tokens?.accentColor, 'secondary', 'tertiary', 'dark', 'light'])].filter(Boolean);
	const pick = pickTileColour(lums, order.map(col).filter(Boolean), col('dark')?.hex);
	background = pick.hex;
	tileNote = `transparent mark (about ${markHex}): tile = ${pick.name} ${pick.hex}, ${pick.ratio.toFixed(1)}:1`;
	if (!tokens) warn(`No ${TOKENS} (run /theme first): the tile fell back to ${pick.name}.`);
	else if (pick.fallback) warn(`No theme colour reaches 3:1 against the mark: the tile fell back to ${pick.name}.`);
	if (!pick.passed) warn(`The tile is only ${pick.ratio.toFixed(1)}:1 against the mark. Ask for the mark on its own background.`);
} else {
	tileNote = 'solid background: used as is';
}
const { dominant } = await sharp(input).stats();

const outputs = [
	['app/icon.png', await png(512)],
	[
		'app/apple-icon.png',
		background ? await brandTile(sharp, input, { size: APPLE_SIZE, background }) : await png(APPLE_SIZE, dominant),
	],
	['app/favicon.ico', ico(await Promise.all(ICO_SIZES.map((s) => png(s))))],
	[STUDIO_LOGO, await brandTile(sharp, input, { size: STUDIO_SIZE, radius: STUDIO_RADIUS, background })],
];

console.log(c.bold(`\nFavicon set and Studio logo from ${src}\n`));
info(`Tile: ${tileNote}`);
for (const [rel, buf] of outputs) {
	if (existsSync(P(rel)) && readFileSync(P(rel)).equals(buf)) {
		info(`${rel} unchanged`);
		continue;
	}
	writeFileSync(P(rel), buf);
	ok(`${rel} written`);
}

// Point the Studio at the PNG, only while branding.js still has the placeholder.
const branding = existsSync(P(BRANDING)) ? readFileSync(P(BRANDING), 'utf8') : '';
if (branding.includes(PLACEHOLDER_URL)) {
	writeFileSync(P(BRANDING), branding.replace(PLACEHOLDER_URL, "logoUrl: '/cms/client-logo.png'"));
	ok(`${BRANDING} logoUrl → /cms/client-logo.png`);
} else if (!branding.includes("'/cms/client-logo.png'")) {
	info(`${BRANDING} logoUrl points elsewhere: left alone`);
}
console.log(`\n${c.dim('Rebuild and check the browser tab and the Studio navbar. npm run check -- --launch confirms the set.')}\n`);

// An .ico holding PNG images (supported by every current browser): a 6-byte
// header, one 16-byte entry per image, then the PNG data.
function ico(pngs) {
	const header = Buffer.alloc(6);
	header.writeUInt16LE(0, 0); // reserved
	header.writeUInt16LE(1, 2); // type: icon
	header.writeUInt16LE(pngs.length, 4);
	let offset = 6 + 16 * pngs.length;
	const entries = pngs.map((data, i) => {
		const size = ICO_SIZES[i];
		const e = Buffer.alloc(16);
		e.writeUInt8(size >= 256 ? 0 : size, 0); // width
		e.writeUInt8(size >= 256 ? 0 : size, 1); // height
		e.writeUInt8(0, 2); // palette
		e.writeUInt8(0, 3); // reserved
		e.writeUInt16LE(1, 4); // colour planes
		e.writeUInt16LE(32, 6); // bits per pixel
		e.writeUInt32LE(data.length, 8);
		e.writeUInt32LE(offset, 12);
		offset += data.length;
		return e;
	});
	return Buffer.concat([header, ...entries, ...pngs]);
}
