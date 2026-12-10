// The projection for a rich-text field (spec 16 P10). Use it inside a query:
//   body[]{ ${PORTABLE_TEXT_FRAGMENT} }
// Link marks (markDefs) come through `...`; inline images get their asset.
export const PORTABLE_TEXT_FRAGMENT = `...,
  _type == "bodyImage" => { alt, caption, hotspot, asset->{ url, metadata{ dimensions } } }`;
