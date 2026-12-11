# Icons and brand graphics

Spec 16 N6 (convention; the icon registry and Studio picker come later), with
the icon cards and decorative masks from P12 / O5 folded in. `/section` follows
it; `/schema` plans the fields for it (`.claude/skills/schema/patterns.md`,
"Icon cards").

## Four kinds, four homes

| Kind | What it is | Where it lives | Who changes it |
| --- | --- | --- | --- |
| **Interface icon** | Part of the UI, never content: arrows, menu, close, chevrons, the phone / mail / pin beside contact details, social glyphs | In code: a component in `components/icons/<Name>.js` (inline SVG, `currentColor`), or a single-colour SVG in `public/images/icons/<name>.svg` drawn as a mask | Developer |
| **Brand graphic** | The client's own marks and decorative shapes: logo variants, a brand mark, a pattern or shape used as decoration | `public/images/brand/<name>.svg` (or `.png`); logos stay in `public/images/logos/` (`<Logo>`, `components.md`) | Developer, from Figma |
| **Content icon** | An icon an editor picks per item: the icon on a service card, a credential, a feature list item | A curated named set in code + a Sanity **select** field holding the name (below) | Editor picks from the set; developer adds to the set |
| **Photo / image** | Real pictures: team, work, places, partner and badge logos that are uploaded as images | Sanity image with `alt` (`<SanityImage>`) | Editor |

Rule of thumb: if an editor would never change it, it is code. If an editor
picks from a few, it is a named set. If an editor uploads it, it is a Sanity
image.

## Single-colour icons are masks

An icon or decorative shape that Figma draws in **one solid colour** (one fill,
no gradient, no image, no second colour) is drawn as a CSS mask, so it takes a
colour slot and follows hover and dark sections without a second file:

```jsx
const MASK = 'url(/images/icons/check.svg) center / contain no-repeat';
<span aria-hidden='true' className='inline-block w-1.5 h-1.5 bg-current' style={{ mask: MASK, WebkitMask: MASK }} />
```

- The file comes down once through `npm run figma-asset -- <url> public/images/icons/<name>.svg`
  (or `public/images/brand/` for a brand shape). Its own fill colour doesn't
  matter: the mask uses only its shape.
- The colour is a class (`bg-current`, `bg-primary`, `bg-light`...), one of the
  six slots. The size is a spacing key, or a named aspect ratio from `/theme`
  for a shape that isn't square.
- Decorative: `aria-hidden='true'`. An icon that carries meaning alone (a
  button with no text) gets an `aria-label` on the button, not on the mask.
- `components/ui/buttonStyles.js` `Arrow` is the reference implementation.

An icon with **two or more colours**, a gradient or an image stays an `<img>`
(or `next/image`) of its file, never recoloured. An inline SVG component in
`components/icons/` is fine for an interface icon used often, as long as it
uses `currentColor`.

## Content icons: a named set + a select field

The editor picks a **name**; the code turns the name into the icon.

- **The set:** `components/icons/contentIcons.js` exports `CONTENT_ICONS`, an
  object of `name: { title, file }` (or `Component`), names lowercase-hyphen
  (`shield-check`). Only icons the design uses go in. Each icon is a
  single-colour mask (above) unless the design has it in several colours.
- **The field:** a string with `options.list` built from the same object, so
  Studio can only offer icons the code can draw (`patterns.md`, "Icon cards").
  The schema plan's field type for it is `icon`.
- **The component** looks the name up after `stegaClean()` and renders nothing
  for an unknown name (an old value after an icon was removed), never a broken
  image.
- Adding an icon later = adding it to `CONTENT_ICONS` (file through
  `figma-asset`). A searchable registry and a Studio picker with previews come
  later (N6); until then the select list is the picker.

## Brand graphics with a tone

A brand mark or decorative shape that sits on both light and dark sections
(`BrandMark` in P12) takes its colour from a small **tone map** in the
component, keyed by the section's background, instead of two files:

```js
const TONE = { light: 'bg-primary', dark: 'bg-light' }; // literal class names
```

The shape is a mask of `public/images/brand/<name>.svg`; its box uses a
**named aspect ratio** from the theme's `aspectRatio` region
(`aspect-<name>`), never an arbitrary `aspect-[...]`. A multi-colour brand
graphic is an image file, chosen by tone (`brand-mark.svg`,
`brand-mark-white.svg`), like `<Logo>`.

## Never

- Never an icon from a CDN or an icon font. Never a temporary Figma asset URL in
  code (`figma-asset` only).
- Never upload interface icons to Sanity, and never make an editor upload an
  icon the design draws in one colour.
- Never redraw, simplify or trace an icon by hand: the file comes from Figma as
  it is.
