# Section, ButtonLink, SanityImage

Moved from `CLAUDE.md` in 1.8.0 (B0). Read it before building or changing a section or a shared component.

- **`<Section>`** (`components/layout/Section.js`): wrap every section's content
  in it. Props: `as` (outer tag, default `section`; use `header` for the hero),
  `id` (outer tag, for anchors), `bg` (class on the OUTER tag so the color runs
  edge to edge), `py` (inner div, full literal class string, default
  `py-5 lg:py-8.75`; pass only to override), `className` (inner div: height, grid,
  gap). Default import. It is starter code: client builds do not edit it, changes
  go through `/promote`.
- **Section spacing (one rule, spec 16 B8, Jordan Dec 10, 2026):** two sections
  in a row on the **same background** share one gap: the later one drops its top
  padding, written out literally (`py='pt-0 pb-5 lg:pb-8.75'`, or the pair of
  whatever `py` the section uses). Both paddings stay when the **background
  changes**: a `bg-*` band after a plain section or the reverse, two different
  `bg-*`, and any section with a **background image or a full-bleed image**,
  which counts as a change on both sides. The padding of a coloured or image
  section sits inside its own background, so dropping it would put the content
  against the edge. The hero (`as='header'`) never drops its top. **When the
  background can't be told** from the previous section's code or from Figma,
  keep both paddings and list the section in the summary; never guess. The gap
  is the default unless the Figma gap snaps to another spacing key (listed with
  the snaps). Replaces the interim "a section that follows another drops its top
  padding".
- **`<ButtonLink>`**: props `href`, `variant`, `external`, `className`, `event`,
  `children`. The look lives in `components/ui/buttonStyles.js` (`VARIANTS`,
  `BUTTON_BASE`, `hasArrow`, `Arrow`; a plain module so server components can
  use it, decision 0026); `ButtonLink.js` is starter code, never styled per
  client. If the top of `buttonStyles.js` still says `STARTER TEMPLATE BUTTON`,
  the buttons haven't been styled for this client yet (`/theme`'s button step):
  flag it to Jordan, do not design around it silently. Always pass `variant`
  explicitly from the keys in `VARIANTS`, choosing the one that contrasts with
  the section background. `tertiary-*` starts as a text link + arrow (the arrow
  a CSS mask of `public/images/icons/arrow-right.svg`); `/theme` restyles it.
- **`<Logo>`** (`components/lib/Logo.js`): `variant` picks the file from
  `public/images/logos/` (`default`, `white`, `footer`). The `footer` slot
  points at the default file; a different footer logo is a new
  `business-name-footer.png` imported into that slot, never a second component.
  Pass `siteName` (from SEO Settings, as SiteShell and Footer do) and the alt is
  "`<siteName>` home"; never pass `alt='logo'`.
- **`<PhoneButton>`** (`components/ui/PhoneButton.js`, starter shared
  component): every call button. Async server component; the number comes only
  from SEO Settings (`tel:` digits), the caller passes `prefix` ("Call"),
  `variant`, `location` (written as `data-track-location`), `unstyled` (plain
  link, `className` styles it). A plain `<a>`: one `phone_click`, no
  `cta_click`. Renders nothing until SEO Settings has a phone. Never hardcode a
  number or point a `ButtonLink` at `tel:`.
- **`<SanityImage>`** + `IMAGE_PRESETS` (`utils/cms/getSanityImageUrl.js`):
  `IMAGE_PRESETS` starts as `{}`. Read the client's current file, never assume a
  preset exists. Fixed-frame slot (same crop every time): add a named preset, one
  per component. Variable-aspect slot: pass `customSize` computed from
  `image.asset.metadata.dimensions.aspectRatio`. Use `fill` when the parent
  defines the box (`relative` + height), fixed width/height otherwise. Never
  override `objectPosition` (hotspot is automatic). Write real `alt` text, or use
  the schema's `alt` field for image arrays.
- **`<PortableText>`** (`components/ui/PortableText.js`, starter shared
  component): every rich-text field. Props: `value` (the array from the query),
  `className` (wrapper: width, spacing from the section). Headings render as
  `h2`-`h4`, body as `.text-paragraph`, captions as `.text-caption`; quotes,
  lists, links (internal ones through `next/link`, outside ones in a new tab)
  and inline images with alt and caption are handled. Don't write a second
  renderer or `.map()` over blocks. An inline image shows once it has been
  uploaded in Studio. Project the field with the fragment:
  `body[]{ ${PORTABLE_TEXT_FRAGMENT} }` (`data/queries/fragments/`).
- **Icons and brand graphics:** `docs/conventions/icons.md` (interface icons in
  code, brand graphics in `public/images/brand/`, content icons as a named set +
  select field, photos as Sanity images; single-colour icons as masks).
- One `h1` per page (the hero). Everything after starts at `h2`.
- Carousels and marquees: marquees need a `prefers-reduced-motion` override and
  hover-to-pause. Use `bg-primary`-style real tokens, not invented color names.

## Full-bleed heroes

- Full-bleed two-column heroes: the outer edge needs `padding + max(0, gap)`, not
  `max(padding, gap)`. Pull the `container`/`wide` widths from the client's
  `tailwind.config.js` `maxWidth`.
