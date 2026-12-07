// lib/seo/buildOrganizationSchema.js
// Builds JSON-LD from live seoSettings data.
// One function handles all schema types — no per-client files.
//
// url: NEXT_PUBLIC_SITE_URL (utils/seo/siteUrl.js). logo: the brand logo,
// the same file the navbar's <Logo> shows (public/images/logos/
// business-name.png), never the OG image (spec 16 F3). Replace the file, keep
// the name, and this follows.

import BrandLogo from '@/public/images/logos/business-name.png'
import { SITE_URL, absoluteUrl } from '@/utils/seo/siteUrl'

// openingHours rows ({ days[], closed, opens, closes }, 24h HH:MM) become
// schema.org OpeningHoursSpecification. Closed rows and incomplete rows are left
// out: a day with no specification reads as closed.
function buildOpeningHours(rows) {
	return (rows ?? [])
		.filter((row) => !row?.closed && row?.days?.length && row.opens && row.closes)
		.map((row) => ({
			'@type': 'OpeningHoursSpecification',
			dayOfWeek: row.days,
			opens: row.opens,
			closes: row.closes,
		}))
}

export function buildOrganizationSchema(seo) {
	if (!seo) return null

	const openingHours = buildOpeningHours(seo.openingHours)

	return {
		'@context': 'https://schema.org',
		'@type': seo.schemaType ?? 'LocalBusiness',
		name: seo.siteName,
		url: SITE_URL,
		logo: absoluteUrl(BrandLogo.src),
		description: seo.defaultDescription,
		telephone: seo.phone,
		email: seo.email,
		...(seo.address && {
			address: {
				'@type': 'PostalAddress',
				streetAddress: seo.address.street,
				addressLocality: seo.address.city,
				addressRegion: seo.address.state,
				postalCode: seo.address.zip,
				addressCountry: 'US',
			},
		}),
		...(seo.serviceAreas?.length && {
			areaServed: seo.serviceAreas.map((area) => ({
				'@type': 'AdministrativeArea',
				name: area,
			})),
		}),
		...(openingHours.length > 0 && { openingHoursSpecification: openingHours }),
		...(seo.priceRange &&{ priceRange: seo.priceRange }),
		contactPoint: {
			'@type': 'ContactPoint',
			telephone: seo.phone,
			contactType: 'customer service',
			email: seo.email,
			areaServed: 'US',
		},
	}
}