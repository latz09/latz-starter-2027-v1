// schemaTypes/partials/richTextField.js
// Long-form copy (Portable Text). Give it a literal name in the schema, so the
// seed can see the field:
//   { name: 'body', title: 'Body', ...richTextField }
// Query it with PORTABLE_TEXT_FRAGMENT and render it with
// components/ui/PortableText.js. Add or remove a style, list, mark or block type
// in all three places (and in scripts/lib/seed.mjs).

import { altField } from './altField'

export const richTextField = {
  type: 'array',
  of: [
    {
      type: 'block',
      // No h1: the page hero has the only one.
      styles: [
        { title: 'Normal', value: 'normal' },
        { title: 'Heading 2', value: 'h2' },
        { title: 'Heading 3', value: 'h3' },
        { title: 'Heading 4', value: 'h4' },
        { title: 'Quote', value: 'blockquote' },
      ],
      lists: [
        { title: 'Bulleted', value: 'bullet' },
        { title: 'Numbered', value: 'number' },
      ],
      marks: {
        decorators: [
          { title: 'Bold', value: 'strong' },
          { title: 'Italic', value: 'em' },
        ],
        annotations: [
          {
            name: 'link',
            type: 'object',
            title: 'Link',
            fields: [
              {
                name: 'href',
                type: 'url',
                title: 'URL',
                description: 'A page on this site (/about) or a full address (https://...).',
                validation: (Rule) =>
                  Rule.required().uri({ allowRelative: true, scheme: ['http', 'https', 'mailto', 'tel'] }),
              },
            ],
          },
        ],
      },
    },
    {
      name: 'bodyImage',
      type: 'image',
      title: 'Image',
      options: { hotspot: true },
      fields: [altField, { name: 'caption', type: 'string', title: 'Caption' }],
    },
  ],
}
