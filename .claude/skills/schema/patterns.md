# Schema patterns

Read when /schema needs one. Match the real files in the project first; these are shapes, not copy-paste if the project differs.

## CTA objects

```js
// Flexible destination
{ name: 'cta', type: 'object', title: 'CTA', fields: [
  { name: 'label', type: 'string', title: 'Label' },
  { name: 'url', type: 'string', title: 'URL', description: 'e.g. /about or https://...' },
] }

// Fixed destination (URL hardcoded in the component, only the text is editable)
{ name: 'cta', type: 'object', title: 'Link to About Page', fields: [
  { name: 'label', type: 'string', title: 'Link Text', description: 'Links to the About page', initialValue: 'Learn more about us' },
] }

// Destination is a CMS document (whichever case study this points to)
{ name: 'cta', type: 'object', title: 'CTA', fields: [
  { name: 'label', type: 'string', title: 'Label' },
  { name: 'caseStudy', type: 'reference', title: 'Linked Case Study', to: [{ type: 'caseStudy' }] },
] }
```

Fixed link groups use named string fields (`agendasLabel`, `contactLabel`), never an array.

## Navigation extras (only if the design needs them)

```js
// on navLink: dropdown
{ name: 'children', type: 'array', title: 'Dropdown Links', of: [{ type: 'object', fields: [
  { name: 'label', type: 'string' }, { name: 'url', type: 'string' } ] }] }

// on navLink: more than one button treatment, or an external system
{ name: 'buttonStyle', type: 'string', title: 'Button Style',
  options: { list: [{ title: 'Primary (filled)', value: 'primary' }, { title: 'Secondary (outline)', value: 'secondary' }], layout: 'radio' },
  hidden: ({ parent }) => !parent?.isButton },
{ name: 'isExternal', type: 'boolean', title: 'External Link', description: 'Opens in a new tab.', initialValue: false },
```

## Collections

```js
export default {
  name: 'serviceOffering', type: 'document', title: 'Service',
  orderings: [{ title: 'Order', name: 'order', by: [{ field: 'order', direction: 'asc' }] }],
  fields: [
    { name: 'title', type: 'string', title: 'Title' },
    { name: 'order', type: 'number', title: 'Display Order' },
    // ...
  ],
  preview: { select: { title: 'title', subtitle: 'order' } },
}
```

A page that previews content owned by a page not being built yet (Home previews Services): create the collection now, query it from Home as a compound query, reuse it later. Do not duplicate the content as inline fields.

**Testimonials.** The starter already has `testimonials.js` (type `testimonial`: `name`, `roleOrCompany`, `quote`, `photo`, `order`). Extend that file, keep its field names, and add `featured` (boolean, default false) when the design shows only some quotes. Query featured ones as `*[_type == "testimonial" && featured == true] | order(order asc){ _id, quote, name, roleOrCompany }`, adding `photo{ alt, asset->{url}, hotspot }` only when the design shows photos (`photo` already carries `altField`). Matched-or-fallback (`seriesTag` + `isDefault`) only when the project has a product or series concept for testimonials to match against. Drop the file entirely if the design has no testimonials.

**Shared icon or badge collection.** When small graphics are reused across schemas (service icons, badges, partner logos), one document type named `icon` with `name`, optional `category` (radio list), and `image`. Reference it with `{ type: 'reference', to: [{ type: 'icon' }] }` and project `"iconUrl": icon->image.asset->url`. Keep the type name `icon` even when it holds badges.

## Rich text (Portable Text)

Long-form copy only (conventions.md). Three starter pieces, used together:

```js
// schema
import { richTextField } from './partials/richTextField'
{ name: 'body', title: 'Body', ...richTextField }   // literal name, or the seed skips it

// query
import { PORTABLE_TEXT_FRAGMENT } from '@/data/queries/fragments/PORTABLE_TEXT_FRAGMENT';
`body[]{ ${PORTABLE_TEXT_FRAGMENT} }`

// component
import PortableText from '@/components/ui/PortableText';
<PortableText value={body} />
```

Styles are normal, h2, h3, h4 and quote (no h1); marks are bold, italic and link; the one block type besides text is `bodyImage` (alt and caption). A client who needs another block type adds it to the partial, the fragment, the renderer and `scripts/lib/seed.mjs` (starter-wide: `/promote`). Seed shape: seed.md.

## siteSettings (footer extras `seoSettings` lacks)

Read the real `seoSettings.js` first and do not duplicate what it has (`siteName`, `phone`, `email`, address, `openingHours`). Footer hours come from `FETCH_SEO_SETTINGS_QUERY` (`openingHours[]{ _key, days, closed, opens, closes }`); the component formats them (group the rows as the design shows, "Closed" for `closed`). Singleton with only the gaps: `fax`, `socialLinks[{platform, url}]`, `footerColumnHeadings`, fixed-destination link labels, `copyrightName`, `legalLinks[{label, url}]`. Add it to `singletonTypes`, the sidebar (settings section), `index.js`, `GLOBAL_TYPES` in `sanity/presentation.js`, and give it `FETCH_SITE_SETTINGS_QUERY.js`.

## Contact page

Groups: Hero (`headline`, `subheadline` text rows 2), Office, Testimonials, SEO.

`office` is three named object fields, not an array, because the set is always these three:
`address { value (text, rows 2), icon (reference to icon) }`, `phone { value, icon }`, `email { value, icon }`, plus a `heading`. Query icons as `"iconUrl": icon->image.asset->url`. Labels ("Address", "Phone") are hardcoded in the component. Hours shown on Contact come from `seoSettings.openingHours` (fetch `FETCH_SEO_SETTINGS_QUERY` in the page), never a page field.

`testimonialSection { sectionLabel, heading }` mirrors Home's. The quotes come from the `testimonial` collection (`featured == true`), so the page query is compound: `{ "page": ..., "testimonials": *[_type == "testimonial" && featured == true] | order(order asc){...} }`.

Form fields are configured in `data/config/contact.js`, not in the page schema. If the design's fields differ from name, email, phone, message, change `contactConfig.formFields` and `sanity/schemaTypes/contactForm.js` together.

## Dynamic route (`app/(site)/<parent>/[slug]/page.js`)

`npm run new-page -- "<parent>/[slug]" --type <type>` writes this page, both queries and the `mainDocuments` entry; the shape, for reading and completing it:

```js
import { notFound } from 'next/navigation';
import { buildPageMetadata as BPM } from '@/utils/seo/buildPageMetadata';
import { fetchContent as fc } from '@/utils/cms/fetchContent';
import { sanityClient } from '@/utils/cms/sanityConnection';
import { FETCH_CASE_STUDY_QUERY as Q } from '@/data/queries/caseStudy/FETCH_CASE_STUDY_QUERY';
import { FETCH_CASE_STUDY_SLUGS_QUERY as SLUGS_Q } from '@/data/queries/caseStudy/FETCH_CASE_STUDY_SLUGS_QUERY';
import PageContainer from '@/components/animations/PageContainer';
import Section from '@/components/layout/Section';

export async function generateStaticParams() {
	// Build time, no request scope: never fc() here (draftMode() throws).
	// sanityClient is null with no Sanity project, so fall back to no params.
	const items = (await sanityClient?.fetch(SLUGS_Q)) || [];
	return items.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }) {
	const { slug } = await params;
	// Passing params tells BPM this is a collection item: no SEO title falls
	// back to the item's own `title` (stegaCleaned, OG title too), never the
	// site default. Dynamic routes only: static pages (no params) keep the
	// site default on purpose, since a singleton's `title` is its Studio name.
	// The detail query must project `title` at the top level. BPM also sets
	// og:url to this slug and twitter:title to the same full title.
	// itemImage: the key of the item's main image in the query result (a single
	// image, `mainImage{ alt, asset->{url}, hotspot }`). og:image is then the
	// item's SEO image, else this image, else SEO Settings, else the default,
	// always 1200x630. Leave itemImage out when the type has no main image.
	return BPM({ slug: `/our-projects/${slug}`, query: Q, params: { slug }, itemImage: 'mainImage' });
}

const CaseStudy = async ({ params }) => {
	const { slug } = await params;
	const data = await fc(Q, { slug });
	// Unknown slug: the (site) 404 (app/(site)/not-found.js), inside the
	// normal shell, recorded as not_found.
	if (!data) notFound();
	return (
		<PageContainer>
			<Section className='h-[80vh] grid place-items-center'>
				<h1>{data?.title}</h1>
			</Section>
		</PageContainer>
	);
};

export default CaseStudy;
export const revalidate = 10;
```

The three rules: `generateStaticParams` guarded (`sanityClient?.fetch`, never `fc`), `notFound()` when the document is missing (never render an empty page with a 200), and the SEO title fallback done by BPM (own SEO title, then the item's `title`; dynamic routes only, never static pages; don't re-implement it in the page, and don't add your own `openGraph`/`twitter`: Next replaces them whole, which would drop BPM's `og:url` and titles). Detail query: `*[_type == "caseStudy" && slug.current == $slug][0]{ title, ..., seo{ ... } }`. Slugs query: `*[_type == "caseStudy" && defined(slug.current)]{ "slug": slug.current }`. Presentation: add `{ route: '/our-projects/:slug', filter: '_type == "caseStudy" && slug.current == $slug' }` to `mainDocuments`. If the empty-params case breaks the build (Next requires at least one param for some output modes), tell Jordan rather than inventing a placeholder slug.
