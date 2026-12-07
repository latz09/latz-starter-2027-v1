// app/(site)/layout.js
// Layout for every public page. The (site) folder is a route group: it adds
// nothing to the URL, it only keeps this layout (and globals.css / Tailwind
// preflight) away from the embedded Studio at /latz-studio.

import '@/app/globals.css';
import SiteShell from '@/components/layout/SiteShell';
import { fetchSeoSettings } from '@/utils/cms/fetchSeoSettings';
import { SITE_URL } from '@/utils/seo/siteUrl';
import { siteTitles } from '@/utils/seo/buildPageMetadata';
import { resolveOgImage } from '@/utils/seo/ogImage';

// Always returns the site metadata, even before SEO Settings is filled in:
// metadataBase comes from NEXT_PUBLIC_SITE_URL (spec 16 F1), never from Sanity.
// Pages (BPM) set their own openGraph/twitter: Next replaces those objects
// whole per segment, so the values here only reach routes without BPM.
// og:image follows the same rule as BPM (utils/seo/ogImage.js); twitter:image
// is left to Next, which copies og:image. Favicons are files only (app/
// favicon.ico, icon.png, apple-icon.png from npm run icons): no `icons` key
// here, it added a second favicon tag and made Next ignore icon.png and
// apple-icon.png.
export async function generateMetadata() {
	const seo = await fetchSeoSettings();
	const { defaultTitle, template } = siteTitles(seo);

	return {
		metadataBase: new URL(SITE_URL),
		applicationName: seo?.siteName,
		title: { default: defaultTitle, template },
		description: seo?.defaultDescription,
		keywords: seo?.keywords,
		verification: {
			google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || '',
		},
		openGraph: {
			title: defaultTitle,
			description: seo?.defaultDescription,
			siteName: seo?.siteName,
			images: resolveOgImage(seo?.ogImage),
			type: 'website',
		},
		twitter: {
			card: 'summary_large_image',
			title: defaultTitle,
			description: seo?.defaultDescription,
			...(seo?.twitterHandle && { creator: seo.twitterHandle }),
		},
	};
}

export default function SiteLayout({ children }) {
	return <SiteShell>{children}</SiteShell>;
}
