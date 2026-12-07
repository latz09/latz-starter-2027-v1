// scripts/lib/color.mjs
// Hex colour helpers shared by npm run theme (email colours) and npm run icons
// (the brand-mark tile). WCAG 2 relative luminance and contrast ratio.

export function normHex(h) {
	const s = h.replace('#', '').toLowerCase();
	return `#${s.length === 3 ? [...s].map((x) => x + x).join('') : s}`.toUpperCase();
}

export const rgb = (h) => [1, 3, 5].map((i) => parseInt(normHex(h).slice(i, i + 2), 16));

export const toHex = ([r, g, b]) =>
	`#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

export function luminance(h) {
	const [r, g, b] = rgb(h).map((v) => {
		const x = v / 255;
		return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

// `amount` of b mixed into a.
export function mix(a, b, amount) {
	const [x, y] = [rgb(a), rgb(b)];
	return toHex(x.map((v, i) => v + (y[i] - v) * amount));
}

// The first candidate { name, hex } with at least `min`:1 against `against`,
// or null. The email accent and the brand-mark tile both pick this way.
export function firstContrasting(candidates, against, min) {
	return candidates.find((x) => x?.hex && contrast(x.hex, against) >= min) || null;
}
