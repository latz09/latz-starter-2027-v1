// scripts/lib/brandTile.mjs
// The brand-mark tile for npm run icons (spec 16 F13): the square mark on a
// contrasting square. Kept apart from icons.mjs so it can be tested on its own.
//
// - A mark on a transparent background (all four corner pixels transparent) is
//   centred on a square filled with the first theme colour that clears 3:1
//   against the mark (WCAG 1.4.11, non-text contrast), measured against 90% of
//   the mark's visible pixels so a multi-colour mark is judged fairly. If no
//   theme colour clears it, white or the dark slot, whichever contrasts more.
// - A mark that already has a solid background is used as is.
// Either way the Studio logo gets rounded corners; apple-icon stays square
// (iOS rounds it itself and shows transparency as black).

import { luminance, toHex } from './color.mjs';

export const TILE_MIN_CONTRAST = 3;
const MARK_INSET = 0.14; // share of the tile left empty on each side of the mark

// { transparent, markHex, lums }: corner transparency, the mark's average
// visible colour (for messages) and the luminance of each visible pixel.
export async function analyseMark(sharp, input) {
	const { data, info } = await sharp(input, { density: 384 })
		.resize(128, 128, { fit: 'cover' })
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });
	const { width: w, height: h } = info;
	const alphaAt = (x, y) => data[(y * w + x) * 4 + 3];
	const transparent = [alphaAt(0, 0), alphaAt(w - 1, 0), alphaAt(0, h - 1), alphaAt(w - 1, h - 1)].every((a) => a < 32);

	const sum = [0, 0, 0];
	const lums = [];
	for (let i = 0; i < data.length; i += 4) {
		if (data[i + 3] < 128) continue;
		const px = [data[i], data[i + 1], data[i + 2]];
		px.forEach((v, k) => (sum[k] += v));
		lums.push(luminance(toHex(px)));
	}
	const markHex = lums.length ? toHex(sum.map((v) => v / lums.length)) : '#000000';
	return { transparent, markHex, lums };
}

// Contrast of a background against the mark: the ratio 90% of the mark's
// visible pixels reach (the 10th percentile).
export function markContrast(bgHex, lums) {
	if (!lums.length) return 21;
	const bg = luminance(bgHex);
	const ratios = lums.map((l) => (Math.max(l, bg) + 0.05) / (Math.min(l, bg) + 0.05)).sort((a, b) => a - b);
	return ratios[Math.floor(ratios.length * 0.1)];
}

// themeColours: [{ name, hex }] in order of preference. Returns
// { name, hex, ratio, passed, fallback }.
export function pickTileColour(lums, themeColours, darkHex = '#000000') {
	for (const col of themeColours) {
		const ratio = markContrast(col.hex, lums);
		if (ratio >= TILE_MIN_CONTRAST) return { ...col, ratio, passed: true, fallback: false };
	}
	const [best] = [
		{ name: 'white', hex: '#FFFFFF' },
		{ name: 'dark', hex: darkHex },
	]
		.map((col) => ({ ...col, ratio: markContrast(col.hex, lums) }))
		.sort((a, b) => b.ratio - a.ratio);
	return { ...best, passed: best.ratio >= TILE_MIN_CONTRAST, fallback: true };
}

const roundedMask = (size, radius) =>
	Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" ry="${radius}"/></svg>`,
	);

// A size × size PNG. background (hex) set: the mark centred on a square of that
// colour. Unset: the mark itself, filling the square. radius > 0 rounds the
// corners (transparent outside them).
export async function brandTile(sharp, input, { size, radius = 0, background = null }) {
	let img;
	if (background) {
		const inner = Math.round(size * (1 - 2 * MARK_INSET));
		const mark = await sharp(input, { density: 384 })
			.resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
			.png()
			.toBuffer();
		img = await sharp({ create: { width: size, height: size, channels: 4, background } })
			.composite([{ input: mark, gravity: 'centre' }])
			.png()
			.toBuffer();
	} else {
		img = await sharp(input, { density: 384 }).resize(size, size, { fit: 'cover' }).png().toBuffer();
	}
	if (radius > 0) {
		img = await sharp(img)
			.composite([{ input: roundedMask(size, radius), blend: 'dest-in' }])
			.png()
			.toBuffer();
	}
	return sharp(img).png({ compressionLevel: 9 }).toBuffer();
}
