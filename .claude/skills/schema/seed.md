# Seed files

Read before writing `docs/seed/`. `npm run seed` writes these files into Sanity as
real, published documents. Phase 1 of `/schema` writes them: the copy by
`npm run seed-copy` from the plan ("Copy from the plan" below), the rest by hand
(content draft as the fallback); Jordan runs the seed after Phase 3.

## Where and which file

```
docs/seed/<page-slug>.json     a page singleton: home.json -> homePage, _id homePage
docs/seed/navigation.json      any other singleton: needs "_type" ("_id" defaults to the type)
docs/seed/seoSettings.json     always: the business facts (see below)
docs/seed/<anything>.json      a TOP-LEVEL ARRAY = list of documents (collection items):
                               each needs "_type" and a stable "_id"
```

Files starting with `_` are ignored. `npm run seed -- --init <slug>` writes a page
skeleton (title, one empty group per screenshot, empty seo) and never overwrites.

**A collection file never takes a page slug.** `services.json` is the services
*page* (`servicesPage`); the service documents go in a file named for what it
holds, `service-items.json` (a top-level array). Same for `team-members.json`,
`projects-list.json` and the like.

## Shape: keys are the schema's field names, nothing else

Walk the schema file you just wrote field by field. A key that is not in the
schema is reported and not written. Types must match the schema (the seed cannot
check that): a paragraph array is an array, a single `text` field is a string.

**How the seed knows the field names:** it reads the schema files as text and
collects every literal `name: '...'` (the file's first one is the document type),
plus those in `schemaTypes/partials/`. A field whose name is built by a helper
(`ctaField('primaryCta')`, a template string, a spread from another file outside
`partials/`) is invisible to it: the key is reported as not in the schema and
skipped. Write field names literally in the schema, or seed that field by hand in
Studio.

```json
{
  "title": "Home",
  "landingHero": {
    "headline": "Roofs that last",
    "intro": ["Paragraph one.", "Paragraph two."],
    "cta": { "label": "Get a quote", "url": "/contact" },
    "heroImages": [
      { "alt": "Crew on a roof", "image": { "$image": "docs/seed/images/hero-1.jpg" } }
    ],
    "_todo": "confirm the phone number with the client"
  },
  "seo": { "title": "Roofing in Stevens Point", "description": "..." }
}
```

| Thing | How |
|---|---|
| Paragraph arrays | A plain JSON array of strings (`of: [{ type: 'text' }]`). Never one string with `\n\n`. |
| CTAs | A plain `{ "label", "url" }` object. A fixed-destination CTA has only `label`. |
| Arrays of objects | Plain objects. The seed adds a deterministic `_key` to each, so re-running never duplicates. |
| Image arrays | `{ "alt": "...", "image": { "$image": "<path or url>" } }`. The alt text seeds; the `$image` marker is skipped. Images from Figma: "Images from Figma" below. |
| A single image field | `{ "alt": "...", "$image": "<path or url>" }` (the alt is the image's `altField`). The alt seeds; the `$image` marker is skipped. With no alt, leave the field out. |
| Opening hours | `seoSettings.json` only: `{ "days": ["Monday", ...], "opens": "08:00", "closes": "17:00" }`, 24-hour HH:MM; a closed day is `{ "days": ["Sunday"], "closed": true }`. |
| Slug | `{ "current": "our-story" }` (the seed adds `_type: "slug"`). |
| Reference | `{ "_ref": "<document _id>" }` (the seed adds `_type: "reference"`). |
| Rich text | Only for a `richTextField` field: an array of blocks and `bodyImage` objects ("Rich text" below). Everything else is paragraph arrays. |
| Missing copy | **Omit the key.** Never `""`, never lorem ipsum. Add a `_todo` note so the gap shows up. |
| Notes | Any other key starting with `_` (`_todo`, `_note`) is a note: ignored by the seed, listed in its output. Only `_todo` is open work (`check` and `report` count it); a `_note` is information, listed but never warned about. |

## Rich text

```json
"body": [
  { "_type": "block", "style": "h2", "children": [{ "text": "How we work" }] },
  {
    "_type": "block",
    "markDefs": [{ "_key": "quote", "_type": "link", "href": "/contact" }],
    "children": [
      { "text": "Every job starts with a " },
      { "text": "free quote", "marks": ["quote", "strong"] },
      { "text": "." }
    ]
  },
  { "_type": "block", "listItem": "bullet", "children": [{ "text": "No deposit" }] },
  { "_type": "bodyImage", "$image": "docs/seed/images/crew.jpg", "alt": "Crew on a roof", "caption": "A spring tear-off" }
]
```

- One block is one paragraph, heading, quote or list item. `_type: "block"` is
  required; `style` is `normal` (default), `h2`, `h3`, `h4` or `blockquote`.
- `listItem` is `bullet` or `number`; `level` (default 1) nests it.
- `marks` is `strong`, `em`, or the `_key` of a link in that block's `markDefs`.
- The seed adds span `_type` / `_key`, `marks: []` and `markDefs: []`. Anything
  else on a block (an unknown style, mark or key) is a problem, never dropped.
- An empty block (no child with text) is refused, naming the file, document and
  field. Spacing between paragraphs needs no empty blocks.
- Inline images are skipped like every image: `alt` and `caption` seed, and the
  image is uploaded into that block in Studio. Until then the site shows nothing there.

## seoSettings.json: always, business facts only

Every Phase 1 writes `docs/seed/seoSettings.json` with the business facts the
design shows. Hours go here (they feed the JSON-LD), never into a page or
`siteSettings`.

```json
{
  "_type": "seoSettings",
  "siteName": "Acme Cleaning Co.",
  "phone": "715-000-0000",
  "email": "hello@acmecleaning.com",
  "address": { "street": "100 Main St", "city": "Wausau", "state": "WI", "zip": "54401" },
  "openingHours": [
    { "days": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], "opens": "08:00", "closes": "17:00" },
    { "days": ["Saturday", "Sunday"], "closed": true }
  ],
  "serviceAreas": ["Wausau", "Marathon County"]
}
```

- Only `siteName`, `phone`, `email`, `address`, `openingHours`, `serviceAreas`.
  A fact the design doesn't show is omitted with a `_todo`, like any copy.
- `email` is the business's public address as the design shows it. If the
  design shows none, omit `email` and add
  `"_todo": "email: no public email in the design, ask the client (A5.6)"`.
  Never a `@latzwebdesign.com` address, not even as a stand-in.
- Not here: the SEO copy (`titleTemplate`, `defaultTitle`, `defaultDescription`,
  `keywords`) is A5.6, `ogImage` is B3, `schemaType` and `priceRange` are
  Jordan's call in Studio. There is no `siteUrl` field: the site's address is
  `NEXT_PUBLIC_SITE_URL` (1.7.2).

## Copy from the plan (`npm run seed-copy`)

Copy values are never typed. `npm run seed-copy` reads `docs/schema-plan.json`
and writes each `final` copy field's text from `docs/figma-cache/<node>/copy.json`,
byte for byte. It refuses while a decision is open or the plan fails its schema.

| Plan | Seed file |
|---|---|
| a page (standalone / compound) | `<page key>.json` (`home.json` for home), one object per section `group` |
| a `settings` entry | `<type>.json` with `"_type"` (`siteSettings.json`, `seoSettings.json`) |
| a collection | `<type-in-kebab>-items.json`, one document per item, `"_id"` `<type>-01`, `-02`... |
| a detail page | nothing (its items are the collection's) |

| Field type | Value |
|---|---|
| `string`, `text`, `url` | the text of its one copy id (more than one id is refused: make it `paragraphs` or split the field) |
| `paragraphs` | one string per id, in order (also any plain list of strings, like `serviceAreas`) |
| `richText` | one `normal` block per id |
| `image` | `{ "alt": ... }` from the image node's `altCopy` (`$image` is yours) |
| `images` | one `{ "alt": ... }` item per image node with an `altCopy` |
| `cta`, `object` | a nested object from `of` |
| `array` with `of` | N items (N = the most ids a child lists); item i takes each child's i-th id |

- `placeholder`, `missing`, `conflict`: the key is not written; while the file
  has no value for it, the object's `_todo` gets a `copy: <field> (<status>)` part.
- Rerun any time: copy values are rewritten, every other key (title, seo, urls,
  `$image`, a placeholder you filled from the content draft, your own `_todo`
  text) is kept, and the `copy:` part of `_todo` is replaced.
- `npm run seed-copy -- --check` fails on any copy value that differs from
  `copy.json` (a hand edit, or a store refreshed since): rerun `seed-copy`, never
  fix the value by hand. `--dry-run` lists what it would write.
- Hours and a split address are structure, not copy: write them from the text in
  `schema-plan.md` with a `_note` naming the copy id(s). Every field you write
  this way (from plan text, not one copy id) also goes into `docs/build-notes.md`
  under Open items → client, as `confirm with client: <field> (<copy ids>)`
  (`seoSettings.openingHours`, `seoSettings.address.city`...), with the ids from
  the `_note`. `seed-copy -- --check` can't catch a misread there; the client can.

## Copy priority

`final` copy from the plan (by `seed-copy`), then the content draft where the
field is `placeholder`, otherwise omit it and keep the `_todo`. Figma comment
pins are not copy. Where a content draft and Figma disagree, Figma wins (and the
analysis already listed the difference).

## What the seed does with them

Fill-empty by default: it writes a field only if the document's field is empty,
arrays that already have anything in them are never touched, and edits made in
Studio are never overwritten. It also fills empty fields in an existing Studio
draft and says which drafts it touched. `--force` overwrites the fields in the
file (Jordan's decision, never yours). `$image` markers are counted and skipped.

**One bad file stops the whole run, by design.** Invalid JSON, a missing
`_type`/`_id`, a lead, an unknown document type, a bad field name or an empty
or malformed Portable Text block in any file is listed under "Problems in docs/seed/ (nothing
was written)" and nothing is written for any file, so a half-seeded dataset never
happens. Fix the file, or seed the good ones by name (`npm run seed -- home about`).

Always `npm run seed -- --dry-run ...` first (the allow rule matches
`--dry-run` first). Claude runs only dry-runs: `npm run seed -- --dry-run --offline`
checks the files with no network or token. A real seed is Jordan's step.

## Images from Figma (`npm run seed -- --images`)

After the text seed, `--images` puts the design's images into the empty image
fields as placeholders (spec 16 B20). Rules: `scripts/lib/seed-images.mjs`.

- **Which fields:** every `image` / `images` field in `docs/schema-plan.json`
  with `imageNodes` (same documents as `seed-copy`: pages, settings, collection
  items `<type>-01`...). An image array inside an array item is skipped and named.
- **Which URL:** read from the saved `get_design_context` blocks (the section's
  entry first), never typed: the layer `data-node-id="<node>"` must use exactly
  one image URL. None or several is listed, never picked: fix the node in the
  plan (the layer that holds the image, not its frame). Every URL and redirect
  must be `https://www.figma.com/api/mcp/asset/...` (`figma-asset`'s check). A
  URL from `download_assets` or `get_screenshot` is not a source; never feed one
  in or widen the check.
- **Once:** downloaded into `docs/seed/images/placeholder-<node>.<ext>`
  (gitignored, with `manifest.json`); a rerun doesn't download again. Before
  uploading, Sanity is asked for the file's sha1: an asset it already has is
  reused, never uploaded twice.
- **Fill-empty:** a field that already has an image is kept (a client upload is
  never replaced). An image array with items is filled item by item; items it
  lacks are not added. `--force` doesn't apply. A document not in Sanity yet is
  skipped: seed the text first.
- **Placeholders:** every asset is `placeholder-<node>.<ext>`; in Studio search
  the media for `placeholder-` to find and replace them before launch.
- **Expired URLs** (Figma keeps them 7 days): the download fails with HTTP 403/404.
  Refresh the section (`npm run figma-refresh`), save its design context again, rerun.
- Claude runs `npm run seed -- --dry-run --images` (add `--offline` for no
  network: every document then counts as there with empty image fields). The real
  `npm run seed -- --images` uploads to Sanity: Jordan's step, unlisted.
