// utils/seo/buildPageMetadata.js
// The `BPM` helper every page's generateMetadata calls.
//
//   Static page:   BPM({ slug: '/about', query: Q })
//   Dynamic route: BPM({ slug: `/projects/${slug}`, query: Q, params: { slug } })
//   Fixed page:    BPM({ slug: '/legal/privacy-policy', title: 'Privacy Policy' })
//                  (no Sanity document: `title` is the page title)
//
// Handles both query shapes: a plain page document ({ seo, ... }) and a
// compound query ({ page: { seo, ... }, <collection>: [...] }).
//
// Title (spec 16 F2):
// - Home ('/'): the home SEO title, else SEO Settings' Default Title, used as
//   the WHOLE title (`absolute`: the layout's title template is not added).
//   So the home SEO title must be a full title, brand included.
// - Other pages: the document's SEO title, else (dynamic routes only, i.e.
//   when params is passed: a collection item) the item's own `title`, else
//   the `title` argument (fixed pages), run through the title template
//   ("About | Acme"). With none of those, the Default Title as the whole title.
//   A collection item never falls back to the site default: every item would
//   share one title. Dynamic routes only, on purpose: a static singleton's
//   `title` is its internal Studio name ("Home Page"). Don't extend the
//   fallback to calls without params.
//
// openGraph and twitter (spec 16 F3): Next replaces these objects whole per
// segment, so every page sets all of them here: og:url (the slug, made
// absolute by the layout's metadataBase), og:site_name, og:type, and the same
// full title on og:title and twitter:title as in <title>.
//
// og:image (spec 16 F28): resolveOgImage() in utils/seo/ogImage.js, always
// set, 1200x630. Page SEO image → SEO Settings → the default file. A dynamic
// route can pass `itemImage`, the key of the item's main image in its query
// result (a single image: `mainImage{ alt, asset->{url}, hotspot }`):
//   BPM({ slug: `/blog/${slug}`, query: Q, params: { slug }, itemImage: 'mainImage' })
// It is used after the item's own SEO image, before SEO Settings. twitter:image
// is not set here: Next copies og:image into it.

import { stegaClean } from 'next-sanity';
import { fetchContent } from '@/utils/cms/fetchContent';
import { fetchSeoSettings } from '@/utils/cms/fetchSeoSettings';
import { resolveOgImage } from '@/utils/seo/ogImage';

// The layout's default title and title template, from SEO Settings, with
// fallbacks so a site with SEO Settings still empty gets sane titles.
export function siteTitles(site) {
	const siteName = site?.siteName || '';
	const defaultTitle = site?.defaultTitle || siteName || undefined;
	const raw = site?.titleTemplate || '';
	// The Studio's initial value '%s | Site Name' counts as unset.
	const template = raw.includes('%s') && !/Site Name/.test(raw)
		? raw
		: siteName ? `%s | ${siteName}` : '%s';
	return { defaultTitle, template };
}

export async function buildPageMetadata({ slug, query, params, title: fixedTitle, itemImage }) {
	const [pageData, site] = await Promise.all([
		query ? fetchContent(query, params) : null,
		fetchSeoSettings(),
	]);
	const { defaultTitle, template } = siteTitles(site);

	// stegaClean: in draft mode fetchContent returns stega-encoded strings,
	// which must never end up in <title> or meta tags.
	const seo = stegaClean(pageData?.seo ?? pageData?.page?.seo);
	const itemTitle = params ? stegaClean(pageData?.title) : undefined;
	const pageTitle = seo?.title || itemTitle || fixedTitle;

	let fullTitle;
	let title;
	if (slug === '/' || !pageTitle) {
		fullTitle = (slug === '/' && seo?.title) || defaultTitle;
		title = fullTitle ? { absolute: fullTitle } : undefined;
	} else {
		fullTitle = template.replace('%s', pageTitle);
		title = pageTitle;
	}

	const description = seo?.description ?? site?.defaultDescription;
	// The item's main image counts for dynamic routes only (params passed).
	const mainImage = params && itemImage ? stegaClean(pageData?.[itemImage]) : undefined;
	const images = resolveOgImage(seo?.ogImage, mainImage, site?.ogImage);

	return {
		...(title && { title }),
		description,
		keywords: seo?.keywords ?? site?.keywords,
		alternates: {
			canonical: slug,
		},
		robots: {
			index: seo?.noIndex ? false : true,
			follow: true,
		},
		openGraph: {
			title: fullTitle,
			description,
			url: slug,
			siteName: site?.siteName,
			type: 'website',
			images,
		},
		twitter: {
			card: 'summary_large_image',
			title: fullTitle,
			description,
			...(site?.twitterHandle && { creator: site.twitterHandle }),
		},
	};
}
