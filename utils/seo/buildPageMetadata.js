// utils/seo/buildPageMetadata.js
// The `BPM` helper every page's generateMetadata calls.
//
//   Static page:   BPM({ slug: '/about', query: Q })
//   Dynamic route: BPM({ slug: `/projects/${slug}`, query: Q, params: { slug } })
//
// Handles both query shapes: a plain page document ({ seo, ... }) and a
// compound query ({ page: { seo, ... }, <collection>: [...] }).
//
// Title: the document's own SEO title, else (dynamic routes only, i.e. when
// params is passed: a collection item) the item's own `title`, else the site
// default. A collection item never falls back to the site default: every
// item would share one title that repeats the brand (the layout's title
// template already adds the site name). openGraph.title always follows.
// Dynamic routes only, on purpose: a static singleton's `title` is its
// internal Studio name ("Home Page"), so static pages keep the site default.
// Don't extend the fallback to calls without params.

import { stegaClean } from 'next-sanity';
import { fetchContent } from '@/utils/cms/fetchContent';
import { fetchSeoSettings } from '@/utils/cms/fetchSeoSettings';

export async function buildPageMetadata({ slug, query, params }) {
	const [pageData, site] = await Promise.all([
		fetchContent(query, params),
		fetchSeoSettings(),
	]);

	// No Sanity yet, or seoSettings not created in the Studio yet.
	if (!site) return {};

	// stegaClean: in draft mode fetchContent returns stega-encoded strings,
	// which must never end up in <title> or meta tags.
	const seo = stegaClean(pageData?.seo ?? pageData?.page?.seo);
	const itemTitle = params ? stegaClean(pageData?.title) : undefined;
	const title = seo?.title || itemTitle || site.defaultTitle;

	return {
		title,
		description: seo?.description ?? site.defaultDescription,
		keywords: seo?.keywords ?? site.keywords,
		alternates: {
			canonical: slug,
		},
		robots: {
			index: seo?.noIndex ? false : true,
			follow: true,
		},
		openGraph: {
			title,
			description: seo?.description ?? site.defaultDescription,
			images: [
				{
					url: seo?.ogImage ?? site.ogImage,
					width: 1200,
					height: 630,
				},
			],
		},
	};
}
