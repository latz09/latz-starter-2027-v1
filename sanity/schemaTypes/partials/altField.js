// schemaTypes/partials/altField.js
// Alt text inside an image field: { type: 'image', options: { hotspot: true }, fields: [altField] }.
// Query it with image{ alt, asset->{url}, hotspot }. A warning (not an error)
// while the image is set and the alt is empty, so placeholder images publish.
// Image arrays keep their { image, alt } wrapper objects instead.

export const altField = {
  name: 'alt',
  type: 'string',
  title: 'Alt text',
  description: 'What the image shows, for screen readers and search engines.',
  validation: (Rule) =>
    Rule.custom((alt, { parent }) => (parent?.asset && !alt ? 'Add alt text for this image' : true)).warning(),
}
