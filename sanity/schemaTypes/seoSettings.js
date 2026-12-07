// schemaTypes/seoSettings.js

export default {
  name: 'seoSettings',
  type: 'document',
  title: 'SEO Settings',
  fields: [
    // ── Site Identity ──────────────────────────────────────────────────────
    {
      name: 'siteName',
      type: 'string',
      title: 'Site Name',
      description: 'Business name as it appears in the title tag. e.g. "Acme Cleaning Co."',
    },
    // No Site URL field (spec 16 F1): the site's address is NEXT_PUBLIC_SITE_URL,
    // set per environment in Vercel (utils/seo/siteUrl.js). A project from before
    // 1.7.2 may show "Unknown field siteUrl" here: remove it, nothing reads it.
    {
      name: 'titleTemplate',
      type: 'string',
      title: 'Title Template',
      description: 'Use %s as the page title placeholder. e.g. "%s | Acme Cleaning Co." Added to every page title except the home page.',
      initialValue: '%s | Site Name',
    },

    // ── Default Meta ───────────────────────────────────────────────────────
    {
      name: 'defaultTitle',
      type: 'string',
      title: 'Default Title',
      description: 'The full home page title, brand included (the Title Template is not added to it), and the title of any page with no title of its own. 50-60 chars. e.g. "Acme Cleaning Co. | House Cleaning in Eau Claire"',
    },
    {
      name: 'defaultDescription',
      type: 'text',
      title: 'Default Description',
      rows: 3,
      description: 'Fallback meta description site-wide. 150-160 chars.',
    },
    {
      name: 'keywords',
      type: 'array',
      title: 'Keywords',
      description: 'Primary site keywords. 5-10 is plenty.',
      of: [{ type: 'string' }],
      options: { layout: 'tags' },
    },
    {
      name: 'ogImage',
      type: 'image',
      title: 'Default OG Image',
      description:
        'Social share image for every page that has none of its own. Served at 1200x630, cropped around the hotspot: upload at least that size. Leave blank and the starter default image is used (launch check blocks).',
      options: { hotspot: true },
    },
    {
      name: 'emailLogo',
      type: 'image',
      title: 'Email Logo',
      description:
        'Logo used in automated emails (new inquiry notifications, auto-responses). PNG or JPG, not SVG: most email apps block SVG.',
    },

    // ── Social ────────────────────────────────────────────────────────────
    {
      name: 'twitterHandle',
      type: 'string',
      title: 'Twitter / X Handle',
      description: 'Include the @. Leave blank if client has no presence.',
    },

    // ── Schema.org ────────────────────────────────────────────────────────
    {
      name: 'schemaType',
      type: 'string',
      title: 'Schema Type',
      description: 'Organization for non-physical businesses. LocalBusiness for everyone else.',
      options: {
        list: [
          { title: 'Organization', value: 'Organization' },
          { title: 'LocalBusiness', value: 'LocalBusiness' },
          { title: 'Restaurant', value: 'Restaurant' },
          { title: 'HomeAndConstructionBusiness', value: 'HomeAndConstructionBusiness' },
          { title: 'CleaningService', value: 'CleaningService' },
          { title: 'Photographer', value: 'Photographer' },
          { title: 'InsuranceAgency', value: 'InsuranceAgency' },
        ],
        layout: 'radio',
      },
      initialValue: 'LocalBusiness',
    },
    {
      name: 'phone',
      type: 'string',
      title: 'Phone Number',
      description: 'e.g. 715-000-0000',
    },
    {
      name: 'email',
      type: 'string',
      title: 'Email Address',
    },
    {
      name: 'address',
      type: 'object',
      title: 'Address',
      fields: [
        { name: 'street', type: 'string', title: 'Street Address' },
        { name: 'city',   type: 'string', title: 'City' },
        { name: 'state',  type: 'string', title: 'State', initialValue: 'WI' },
        { name: 'zip',    type: 'string', title: 'ZIP Code' },
      ],
    },
    // Opening hours (decision S11 in spec 16): output as LocalBusiness
    // openingHoursSpecification by buildOrganizationSchema. Sections that show
    // hours (footer, contact) read them from FETCH_SEO_SETTINGS_QUERY.
    {
      name: 'openingHours',
      type: 'array',
      title: 'Opening Hours',
      description:
        'One row per set of days with the same hours. Given to search engines, and shown on the site wherever the design lists hours. Leave empty if the business has no public hours.',
      of: [
        {
          type: 'object',
          name: 'hoursRow',
          fields: [
            {
              name: 'days',
              type: 'array',
              title: 'Days',
              of: [{ type: 'string' }],
              options: {
                list: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
                layout: 'grid',
              },
              validation: (Rule) => Rule.required().min(1).unique(),
            },
            { name: 'closed', type: 'boolean', title: 'Closed', initialValue: false },
            {
              name: 'opens',
              type: 'string',
              title: 'Opens',
              description: '24-hour time, e.g. 08:00',
              hidden: ({ parent }) => parent?.closed,
              validation: (Rule) =>
                Rule.custom((v, { parent }) =>
                  parent?.closed || /^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? true : 'Use 24-hour HH:MM, e.g. 08:00',
                ),
            },
            {
              name: 'closes',
              type: 'string',
              title: 'Closes',
              description: '24-hour time, e.g. 17:00',
              hidden: ({ parent }) => parent?.closed,
              validation: (Rule) =>
                Rule.custom((v, { parent }) =>
                  parent?.closed || /^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? true : 'Use 24-hour HH:MM, e.g. 17:00',
                ),
            },
          ],
          preview: {
            select: { days: 'days', closed: 'closed', opens: 'opens', closes: 'closes' },
            prepare({ days, closed, opens, closes }) {
              return {
                title: (days || []).join(', ') || 'No days picked',
                subtitle: closed ? 'Closed' : `${opens || '?'} to ${closes || '?'}`,
              }
            },
          },
        },
      ],
    },
    {
      name: 'serviceAreas',
      type: 'array',
      title: 'Service Areas',
      description: 'Cities or counties served. Used in schema areaServed.',
      of: [{ type: 'string' }],
      options: { layout: 'tags' },
    },
    {
      name: 'priceRange',
      type: 'string',
      title: 'Price Range',
      description: 'For LocalBusiness schema. $, $$, $$$, or $$$$',
      options: { list: ['$', '$$', '$$$', '$$$$'], layout: 'radio' },
    },
  ],
  preview: {
    select: { title: 'siteName', subtitle: 'defaultTitle' },
  },
}
