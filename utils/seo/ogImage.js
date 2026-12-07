// utils/seo/ogImage.js
// One OG image rule (spec 16 F28). BPM and app/(site)/layout.js both call
// resolveOgImage(), and nothing else sets og:image:
//
//   Static page:        page SEO image → SEO Settings OG image → default file
//   Dynamic-route item: item SEO image → item main image → SEO Settings → default
//
// Every og:image is 1200x630: Sanity images are cropped to that by URL params
// (around the hotspot), and the default file is 1200x630 already.
// twitter:image is never set: Next copies og:image into it.
//
// No app/opengraph-image.* file on purpose: Next attaches a file-based OG image
// only to its own segment, and every page's openGraph object (BPM) replaced it,
// so it never reached a page. The default lives in public/ and is pointed at.

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

// The starter's placeholder (Latz artwork). npm run check -- --launch blocks
// while it is still the starter's file and SEO Settings has no OG image.
export const DEFAULT_OG_IMAGE = '/images/og/default-og.jpg';

// A projected Sanity image (`ogImage{ asset->{url}, hotspot }`, or a single
// image `image{ alt, asset->{url}, hotspot }`) → a 1200x630 JPEG URL, cropped
// around the hotspot. Returns null for an empty image.
export function sanityOgUrl(image) {
	const url = image?.asset?.url;
	if (!url) return null;
	const params = new URLSearchParams({
		w: String(OG_WIDTH),
		h: String(OG_HEIGHT),
		fit: 'crop',
		fm: 'jpg',
		q: '85',
	});
	const { x, y } = image.hotspot || {};
	if (typeof x === 'number' && typeof y === 'number') {
		params.set('crop', 'focalpoint');
		params.set('fp-x', x.toFixed(3));
		params.set('fp-y', y.toFixed(3));
	}
	return `${url}?${params}`;
}

// The first image that is set, as the openGraph.images array.
export function resolveOgImage(...candidates) {
	const url = candidates.map(sanityOgUrl).find(Boolean) || DEFAULT_OG_IMAGE;
	return [{ url, width: OG_WIDTH, height: OG_HEIGHT }];
}
