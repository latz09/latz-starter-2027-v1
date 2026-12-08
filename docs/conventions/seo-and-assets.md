# SEO, OG images, favicons, Studio logo, cache

Moved from `CLAUDE.md` in 1.8.0 (B0). Read it before touching `utils/seo/`, OG images, favicons, the Studio logo or cache values.

- **One OG image rule** (`utils/seo/ogImage.js`, BPM and the `(site)` layout
  only): page SEO image → SEO Settings Default OG Image →
  `public/images/og/default-og.jpg`. A dynamic route passes `itemImage` (the key
  of the item's main image) to BPM and gets item SEO image → main image → SEO
  Settings → default. Every one is 1200x630 (Sanity images cropped by URL params
  around the hotspot). `twitter:image` is never set: Next copies `og:image`.
  `ogImage` is projected `ogImage{ asset->{url}, hotspot }`. Never add an
  `app/opengraph-image.*` file (a page's `openGraph` replaces it).
- **Favicons are files only**, from `npm run icons` (square brand mark →
  `app/favicon.ico`, `icon.png`, `apple-icon.png`).
  Never an `icons` key in a layout: it duplicates the favicon tag and makes Next
  ignore `icon.png`/`apple-icon.png`.
- **Studio logo rule:** the square brand mark on a contrasting rounded square,
  never the wordmark (Studio shows it at 25 × 25). The designer exports only the
  square mark (icon only) as a PNG, transparent or on its own background.
  `npm run icons` makes the tile from the same `brand-mark.png`
  (`public/cms/client-logo.png`, `branding.logoUrl`; also `app/apple-icon.png`,
  square): a transparent mark goes on the first theme color with 3:1 against it
  (else white or the dark slot), a solid one is used as is. Same contrast helpers
  as the email accent (`scripts/lib/color.mjs`). One mark feeds the favicons
  and Studio.
- **Cache:** pages `export const revalidate = 10` and `fetchContent` uses 10
  while building; all raised to 60 at launch (runbook B4, after its fail test: a client's
  edit shows within a minute), SEO Settings to 300 (it rarely changes).
  `check -- --launch` blocks on any left. `revalidate` goes only in page and
  layout files: Next ignores it in a component, so never export one there.
