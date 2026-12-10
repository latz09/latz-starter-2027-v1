# Schema conventions

Moved from `CLAUDE.md` in 1.8.0 (B0). Read it before writing or changing anything in `sanity/schemaTypes/`, and in `/schema` before Phase 1.

## The Figma design is the source of truth

The one copy of this rule (`/schema` SKILL.md points here).

- **Required:** the Figma design. Nothing else. Read it in this order:
  1. **`docs/figma.json` links first** (spec 16 B2): the file, the style guide,
     each page's desktop frame (and mobile frame when there is one), read through
     the Figma MCP. `npm run docs` shows what it holds and whether it's filled in.
     `/schema`'s analysis fills in each page's `sections` (`key`, `figmaName`
     exactly as the MCP returns it, `node`, `mobileNode`) and `shared`; Jordan
     confirms the page map.
  2. **Screenshots as the fallback**, where a page or section has no link:
     **one per section**, `NN-<page-slug>-page-<section-name>.ext`, NN restarting
     per page. The slug picks the page (a dynamic route uses its filename-safe
     form: `blog/[slug]` → `blog-slug`), the section name becomes the schema group
     (`landingHero`) and component (`<LandingHero/>`), NN sets the order. A
     `figma.json` section `key` is the same name without the extension, so a
     link and a screenshot of one section line up. See `docs/README.md`.
- **Design tier** (S17, `docs/build-plan.md` and `figma.json` `tier`):
  Essentials is what every rule assumes; Full features (variables, components,
  named layers) are used when present, never required.
- **Optional background:** overview, wireframe, content draft(s), design brief.
  They give context and suggest answers; they never override the Figma design.
  **Where one disagrees with Figma, Figma wins, and the analysis lists the
  difference.** Never follow the doc silently, never leave the difference out.
- **Behavior Figma can't show** (CMS vs hardcoded, what is a collection,
  filtering, who edits what, fixed vs variable counts) is asked in `/schema`'s
  analysis against the final design. A doc can suggest the default; Jordan decides.
- **Copy priority** for every piece of text: final copy visible in the Figma
  design, then the content draft where Figma shows placeholder text (lorem ipsum,
  "Heading goes here"), otherwise empty and flagged. Figma comment pins are
  annotations, not copy.
- **The build plan** (`docs/build-plan.md`, runbook A0, and its summary in the
  "Client project" section of `CLAUDE.md`) is not a design doc: it says which
  pieces are Custom (extra forms, payments, e-commerce, booking, embeds, member
  areas) and who owns their data. Figma decides layout and copy; the build plan
  decides what Sanity holds for a Custom item. Where they conflict (Figma shows a
  feature the plan doesn't list, or the reverse), the analysis lists it.
  `npm run docs` also compares the plan's page list with `figma.json`.

## Schemas

- `npm run new-page` scaffolds each page (stub schema + query + page file +
  registration). You replace the stub with the real section fields.
- **Page schemas** are singletons: `name` camelCase (`homePage`), `type:
  'document'`, first field `title` with `initialValue`. Each section is an
  **object field assigned to a numbered group** (`① Hero`, `② ...`), because whole
  groups are passed to components. `🔍 SEO` is always the last group, and must be
  declared in `groups` even on a title-only stub.
- **SEO:** `import { seoField } from './partials/seoField'` (named import). Spread
  it exactly once, at the end: `...seoField.map((f) => ({ ...f, group: 'seo' }))`.
- **Images: two forms, never mixed.** Every image has `options: { hotspot: true }`.
  | | Schema | Query |
  |---|---|---|
  | Single image | `{ type: 'image', fields: [altField] }`: alt inside the image | `image{ alt, asset->{url}, hotspot }` |
  | Image array (more than one image in a field) | `of: [{ type: 'object', fields: [image (no altField), alt] }]`: alt beside the image | `images[]{ _key, alt, image{ asset->{url}, hotspot } }` |

  `import { altField } from './partials/altField'` (a warning, not an error,
  while the alt is empty). Never put `altField` inside an array item's image too.
- **Multi-paragraph copy is an array of paragraphs**: `type: 'array', of: [{ type:
  'text', rows: 4 }]`, `Rule.max(N)` matching the design. Never one `text` field
  with `\n\n`. A single paragraph stays a plain `text` field.
- **Rich text only for long-form copy** (an article, a policy, a story with
  subheadings, lists, links or inline images). Section copy stays paragraph
  arrays. Use the partial, with a literal field name so the seed sees it:
  `{ name: 'body', title: 'Body', ...richTextField }` (`import { richTextField }
  from './partials/richTextField'`). Query and renderer:
  `.claude/skills/schema/patterns.md` "Rich text".
- **`docs/seed/`** holds the copy `npm run seed` writes into Sanity: one JSON file
  per page (`home.json` → `homePage`), keys exactly the schema's field names.
  Paragraph arrays are JSON arrays, missing copy is left out with a `_todo` note.
  Shape and rules: `.claude/skills/schema/seed.md` and `docs/README.md`.
- `initialValue` comes from the final copy in the Figma design (headlines, CTA
  labels, headings), the content draft where Figma shows placeholder text. Not
  lorem ipsum, not Figma comment pins.
- **Icons:** `@sanity/icons` has no root named exports. One subpath import per
  icon: `import { CogIcon } from '@sanity/icons/Cog'`. Verify before use:
  `node scripts/check-icon.mjs Cog Home`. Never guess a name.
- `structure.js` must export `structure`, `singletonActions`,
  `singletonNewDocument` as `sanity.config.js` imports them. `new-page` keeps
  `singletonTypes` in sync; add collections yourself in the existing style.
- Fixed-destination CTA: only a `label` field. Flexible CTA: `label` + `url`. CTA
  to a CMS document: a `reference`. Fixed link groups: named string fields, not an array.
- `seoSettings` and `contactForm` schemas, `FETCH_SEO_SETTINGS_QUERY`,
  `sanity.config.js`, and `Section.js` are not regenerated by `/schema`. Footer
  extras that `seoSettings` lacks go in a new `siteSettings` singleton.
- **Opening hours live in `seoSettings.openingHours`** (`{ days[], closed,
  opens, closes }`, 24h HH:MM), projected by `FETCH_SEO_SETTINGS_QUERY` and
  output by `buildOrganizationSchema` as `openingHoursSpecification` (closed and
  incomplete rows dropped, key omitted when none). A section that shows hours
  reads them there; never add hours to a page or `siteSettings`.
  `docs/seed/seoSettings.json` (business facts only) is a standard `/schema`
  Phase 1 output.
- Full patterns (nav, testimonials, collections, dynamic route) are in
  `.claude/skills/schema/patterns.md`.
