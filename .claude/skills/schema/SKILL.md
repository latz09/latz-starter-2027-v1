---
name: schema
description: Client projects only. Analyse the Figma design into docs/schema-plan.json (copy by id from figma-copy, decisions in grilling rounds), then build the Sanity schemas, GROQ queries and page files in three phases, pausing for approval after each.
disable-model-invocation: true
argument-hint: "[optional: page slugs to limit the run, e.g. home about]"
---

# /schema

Turns the Figma design (`docs/figma.json` links, screenshots in `docs/` as the fallback) into schemas, queries and page files. Follow `CLAUDE.md` and `conventions.md` (next to this file) for every convention. Code patterns (CTA, nav, testimonials, collections, dynamic routes, footer settings) are in `patterns.md` next to this file: read it before Phase 1.

## Guard

Read `package.json`. If `name` is `latz-starter`, stop and say: "/schema is for client projects. This is the starter, and only /promote edits it." Do nothing else.

## Session start

Targeted reads only (`docs/conventions/session-handoff.md`): the **Pick up here** block of `docs/build-notes.md` (Read with `limit: 25`; a later phase in a new session also reads `## Current step` and `## Decisions`), then `docs/build-plan.md`, `docs/figma.json` and `docs/schema-plan.md` when it exists, as Step 1 says. Missing or still a template: say so in one line and carry on.

## The Figma design is the source of truth

The rule (`docs/figma.json` links first, screenshots as the fallback, design tier, background docs, copy priority, build plan) is in `conventions.md` next to this file, "The Figma design is the source of truth": read it before Step 1.

**Figma store:** read `docs/figma-cache/` before calling Figma, save every page-level `get_metadata` and every `get_design_context` with `npm run figma-save`, and read frames through `npm run figma-frames`; never edit or condense an entry. Copy comes only from `npm run figma-copy` (below), never retyped. Rules: `docs/conventions/figma-store.md`.

## Step 1: Read, don't ask

Run `npm run docs -- --json` first: it lists the optional background docs it found
(overview, wireframe, brief, and every content draft), every page and its sections
in order, the schema group + component name each screenshot maps to, and any seed
file already in `docs/seed/`. Fix any naming problems it reports (or tell Jordan)
before continuing. Then read the rest yourself. **If `figma.status` isn't `filled`
and there are no page screenshots, stop** and say: "/schema needs the Figma design:
fill in `docs/figma.json` (runbook A5.1), or add screenshots named
`NN-<slug>-page-<section>.png` to `docs/`." A missing overview, wireframe, content
draft or brief is fine: say which you found and carry on.

**Design readiness (B24):** with `figma.status` `filled` and no `docs/reviews/*-design-readiness.json` yet (A5.1 didn't run it), save any page frame the store lacks (`get_metadata` + `npm run figma-save`), run `npm run design-check`, and put its item counts in the analysis. The same saved metadata feeds the analysis; never read the review's HTML.

**Build plan:** the JSON's `buildPlan.status`. `filled`: read `docs/build-plan.md`
and the "Build plan" summary in `CLAUDE.md`. `placeholders`: read it too, list
the unfilled slots (`buildPlan.placeholders`) and ask Jordan about the ones that
matter (a Custom item's data owner, env vars). `template` or `missing`: say so
("docs/build-plan.md is missing" / "is still the starter template") and ask
Jordan, before Step 2, whether the site has custom pieces: extra forms, payments
(Square), e-commerce (Shopify), booking, third-party embeds or APIs, member areas.
Wait for the answer. "None" means carry on; anything else is analysed as a Custom
item in Step 2 (and suggest filling in the build plan, runbook A0).

- **The Figma design:** every page screenshot. **View each image.** `$ARGUMENTS`
  limits which pages, if given.
- **Optional background docs**, whichever exist: overview, wireframe, every
  content draft, design brief. Read them as background and as the fallback copy
  source. Note every place one disagrees with the Figma design.
- Real files: `CLAUDE.md`, `conventions.md` and `patterns.md` (next to this file), `sanity/schemaTypes/` (all, `index.js` first), `sanity/structure.js`, `sanity.config.js` imports, `sanity/presentation.js`, `data/queries/**`, `data/config/navigation.js`, `data/config/contact.js`, `utils/seo/buildPageMetadata.js`, `app/(site)/**/page.js`.
- Which schema files that `structure.js` names actually exist? Trust the folder, not the sidebar.

**SEO plan:** if `docs/seo-plan.json` exists (C3), read it and set `seoPlan` in the plan; otherwise skip it silently.

## Step 2: Analysis → `docs/schema-plan.json`. Then wait.

The analysis writes no code. It writes three things, in this order:

- **The section map** into `docs/figma.json` (`sections` per page: `key`, `figmaName`, `node`, `mobileNode`), from the saved page frames (`npm run figma-frames`). `npm run validate -- docs/figma.json` after.
- **The copy, per section.** For each section node: `get_design_context` with `excludeScreenshot: true` (one call per section; no screenshots for the analysis), `npm run figma-save -- get_design_context <node> <file>`, then `npm run figma-copy -- <page key>` (or `<node>`). It writes `docs/figma-cache/<node>/copy.json`: every text string, verbatim, in document order, with a stable id (`<node>-t01`). Read the printed list or the JSON; never retype a string. A mobile frame whose copy differs: save it too, and mark the field `conflict`.
- **`docs/schema-plan.json`, the only source** (`docs/schemas/schema-plan.schema.json`): pages → sections (key, figmaName, node, mobileNode, group, component, shared) → fields; each text field's `copy` is `{ status, ids }` with copy ids, never the text (`final` / `placeholder` / `missing` / `conflict` + `mobileIds`); each image field lists its `imageNodes` (the seed downloads them); shared components, collections, settings, decisions and questions. Then `npm run validate -- docs/schema-plan.json` (it fails on a copy id that isn't in the store) and `npm run render-schema-plan`, which writes `docs/schema-plan.md` with the copy text resolved. **Never edit the markdown;** change the JSON and rerun.

**Grilling rounds.** Ask the decisions a few at a time (3-5 per round), each with its options, a recommendation and why, in chat (until the build page exists, C7). Write each one into `decisions` before you ask it (`round`, `options[].key`, `recommendation`, `status: open`); when Jordan answers, write `answer` + `status: answered` and rerun the render, then the next round. Facts that aren't Jordan's to decide (copy for the client, a design fix for Alyssa) go into `questions` with their `owner`. Ids are stable: never renumber, a dropped decision keeps its id with `status: dropped`.

What the plan covers, item by item:

1. **Page inventory:** name, slug, singleton type (camelCase), sections as shown in the Figma design, standalone or compound query.
2. **Collections:** type, fields, which pages query them, who manages them.
3. **Changes from the starter:** pages added/removed (starter has home, about, services, contact), collections added/removed, nav changes, anything unneeded.
4. **Where the optional docs disagree with the Figma design.** List every difference (a section the wireframe has that Figma dropped, a reordered page, changed copy, a field the brief mentions that Figma doesn't show), doc by doc, and say Figma wins. If no optional docs exist, say so. Leave Figma comment pins out and flag them.
5. **Copy state, per field:** the `copy.status` of each field: `final` (Figma's real copy), `placeholder` (stand-in text in Figma: the seed falls back to the content draft), `missing` (no text: left empty, a `_todo`), `conflict` (desktop and mobile differ: a question for Alyssa). The rendered `schema-plan.md` is what Phase 1 seeds from.
6. **Contact fit:** compare the design's form fields against `contactConfig.formFields` and `sanity/schemaTypes/contactForm.js`. Flag mismatches.
7. **Behavior questions, asked against the final design.** Each one names what you see in Figma and offers a default, with the optional doc's suggestion where there is one ("wireframe says CMS; Figma shows a filterable grid"). Jordan answers; the doc never decides. Ask only what changes the output: CMS or hardcoded; single or multiple images; separate collection or inline array; shared singleton or per-page group; min/max limits; each CTA fixed or flexible; fixed or variable counts (default to an array); a preview of content owned by a page not being built yet (default: shared collection); more than one button treatment in nav or footer; testimonial shape; footer fields `seoSettings` lacks (`siteSettings`); who edits what.
8. **Custom items** (from the build plan, or Jordan's answer in Step 1; "none" if none). For each one:
   - **Data ownership: who owns what, and what that means for the schema.** Sanity never duplicates data the third party owns. For example, Shopify owns products: by default Sanity stores only the product handle or ID plus editorial fields (intro copy, extra images, which products to feature); if the build plan says to keep specific product fields in Sanity, follow the plan and note why here.
   - **Forms:** an extra form that creates leads goes through the contact API path (private `leads.*` IDs, attribution, `lead_submitted`; decision 0019), never a second write path. Say which fields it adds and whether `contactForm.js` changes.
   - **Conversions and referrers:** a conversion other than a lead (purchase, booking) and how it's tracked; a domain the visitor leaves to (`ignoredReferrers`, A5.6).
   - **What it adds outside the schema:** env var names, routes, components, and the manual pre-launch checks from the plan. List them; don't build the integration in `/schema`.
   - Where the plan and the Figma design disagree, list it.
9. **Shared components.** Patterns that repeat in 2+ sections (cards, section headings, CTA bands, stat rows...): propose one shared component each, with its name (`SectionHeading`), the sections that use it, and its props. Jordan approves, edits or drops each.

Do not ask what the Figma design already shows (counts, layout, visible copy). Do ask behavior, even when a doc seems to answer it. **Stop after each round. Wait for Jordan's answers.** Phase 1 starts when no decision is `open` (set `phase` to `phase-1`).

## Phase 1: Schemas

Write or update, then stop for approval:

- **Shared components list:** write the approved list from analysis item 9 into
  the "Client project" section of `CLAUDE.md`, under a `### Shared components`
  heading: one line each, `` `components/ui/<Name>.js`: what it is; used by
  <page>/<section>, ...; props ``. Write the list only; `/section` builds each
  component the first time a section needs it.

- **Scaffold each page with the script.** For every page in the inventory run
  `npm run new-page -- <slug> [--title "..."] [--icon <IconName>]`. It creates
  the stub schema, query and page file and registers the page in
  `schemaTypes/index.js`, `structure.js` (sidebar + `singletonTypes`) and
  `presentation.js` `PAGES`. It is idempotent and skips what exists, so it is
  safe to run for every page. Pick an icon per page (verify with
  `node scripts/check-icon.mjs <name>`; it defaults to `Document`).
- **Dynamic routes** use the same script, quoted:
  `npm run new-page -- "<parent>/[slug]" --type <collectionType> [--title "..."]`.
  It creates the page file, detail and slugs queries and the `mainDocuments`
  entry, plus a collection stub in the schemas and sidebar when no schema defines
  the type yet. Replace the stub's fields and delete its `@stub new-page` line;
  an existing collection needs a `slug` field.
- Then fill in the real section fields in each `sanity/schemaTypes/<type>.js`,
  replacing the stub. **One numbered group per section in the Figma design, in design order**
  (the order `npm run docs` shows), the group named after the section
  (`landing-hero` → group `landingHero`). Singleton pages follow the `conventions.md`
  schema rules: numbered groups with one object field per section, `title` first
  with `initialValue`, `seoField` once at the end, `🔍 SEO` group declared.
- Paragraph arrays, hotspot on images. A single image carries its alt inside it: `fields: [altField]` (`import { altField } from './partials/altField'`, a warning when the alt is empty). Image arrays stay `{ image, alt }` objects. `Rule.max`/`min` from the design. Long-form copy (subheadings, lists, links, inline images) uses `...richTextField` instead (patterns.md "Rich text").
- `initialValue` from the final copy in the Figma design (content draft where Figma shows placeholder text).
- `navigation.js`: `initialValue` listing every page, last link `isButton: true`. Add `children`, `buttonStyle`, `isExternal` only if the design needs them.
- Collections: `name` camelCase singular, `order` field when order matters and is not a date, `orderings`, meaningful `preview`. File fields: `options: { accept: '.pdf' }`.
- Pages not built this round stay stubs (`new-page` already made them title + SEO).
- Pages the design **drops** (a starter page not in the design): confirm with
  Jordan, then `npm run remove-page -- <slug>` (deletes the files and
  de-registers; it does not touch navigation content).
- **Collections** without their own route are manual (not scaffolded): add the
  schema file, and register it in `sanity/structure.js` and `schemaTypes/index.js`
  yourself.
- `sanity/structure.js`: `new-page` placed each page's sidebar item and
  `singletonTypes` entry. Adjust the icon or order if needed, and add collections,
  Leads (title "Leads", never "Form Submissions") and settings in the existing style with `S.divider()`s. Keep
  the three exports `sanity.config.js` imports.
- **Icons:** run `node scripts/check-icon.mjs <names>` for every icon used (page
  icons and section-field icons). Subpath imports only. Reuse a safe icon over guessing.
- `sanity/schemaTypes/index.js`: `new-page` added the pages (grouped with the
  other `*Page` entries). Add collections, `siteSettings` yourself; keep the
  order navigation, pages, collections, siteSettings, seoSettings, contactForm.
- Never touch `seoSettings.js`, `contactForm.js` (unless step 2.5 found a field mismatch), `seoField.js`, `sanity.config.js`. **Opening hours are the exception that needs no edit:** they already live in `seoSettings.openingHours` (feeding the JSON-LD), so a design that shows hours (footer, contact) reads them from `FETCH_SEO_SETTINGS_QUERY`. Never add an hours field to a page or `siteSettings`.

### Phase 1 also writes the seed files

Once the schemas are written, write the copy into `docs/seed/` so Jordan reviews it with the schemas, before anything reaches Sanity. Full shape and rules are in `seed.md` next to this file: read it first.

- One file per page, `docs/seed/<slug>.json` (`npm run seed -- --init <slug>` writes a skeleton from the screenshot group names). Other singletons (`navigation`, `siteSettings`) and collection items too, per `seed.md`.
- Always `docs/seed/seoSettings.json` too: the business facts the design shows (name, phone, public email, address, opening hours, service areas). Business facts only: the SEO copy is A5.6, the site URL and OG image are B3. No public email in the design: leave `email` out with a `_todo` (A5.6 asks the client), never a `@latzwebdesign.com` address. Shape in `seed.md`.
- Walk the schema file you just wrote field by field, so every key, array and object matches it.
- Copy priority: the `final` copy in `docs/schema-plan.md` (resolved from `copy.json`, copied as it stands), then the content draft where the field is `placeholder`, otherwise (`missing`, `conflict`) **omit the key** and add a `_todo` note so the gap is visible. Never invent copy, never lorem ipsum, never retype it from Figma.
- Images: write the `alt` text (a single image: `{ "alt": "...", "$image": "<path or url>" }`; an image array item: `{ "alt": "...", "image": { "$image": "..." } }`), with the `$image` path if the source is known. The seed skips the image itself in this version; the alt still seeds.
- Validate with `npm run seed -- --dry-run --offline` (always `--dry-run` first). It checks the files without touching Sanity. Fix what it reports.
- **Do not run a real seed.** Seeding is Jordan's step, after Phase 3.

Run `npm run build` and `npm run lint`. Fix what breaks. Build catches import and syntax errors only, not Studio-level schema warnings (unknown group, duplicate field). Say so.

Then say: "Phase 1 done: <files>, plus docs/seed/<files> (copy from Figma; <N> fields missing, listed as _todo). Build and lint pass. Review the seed files like you review the schemas. Open /latz-studio and check for red or yellow warnings on each new document. Ready for queries?" **Stop.**

## Phase 2: Queries

After approval:

- `data/queries/pages/FETCH_<PAGE>_PAGE_QUERY.js`; collections get their own folder (`data/queries/<type>/`). Export name equals filename.
- Project every field in the schema, matching its structure. Singletons filter by `_type` and `_id`. Compound query for any page that shows a collection: `{ "page": ..., "<collectionKey>": ... }`.
- Resolve images `image{ alt, asset->{url}, hotspot }` (arrays: `heroImages[]{ _key, alt, image{ asset->{url}, hotspot } }`), files `"fileUrl": file.asset->url`, references with `->{...}`, the standard `seo{...}` block.
- Dynamic routes also get `FETCH_<X>_SLUGS_QUERY.js` returning `{ "slug": slug.current }`.
- New `FETCH_SITE_SETTINGS_QUERY.js` if you added `siteSettings`. Never regenerate `FETCH_SEO_SETTINGS_QUERY.js` (it already projects `openingHours`).
- `FETCH_NAVIGATION_QUERY.js`: project `label, url, isButton` (plus `buttonStyle`, `isExternal`, `children[]{label,url}` if the schema has them).

Run `npm run build` and `npm run lint`. Then: "Phase 2 done: <files>. Ready for page files?" **Stop.**

## Phase 3: Page files

After approval. `new-page` already created each `app/(site)/<slug>/page.js`
(home is `app/(site)/page.js`) and added it to `PAGES`. Here you adjust those
page files to match the real queries:

- Placeholder content shows the page title (`data?.title`, or `data?.page?.title`
  for a compound query). Do not write section components: `/section` does that.
- **Existing page files whose query became compound** (`{ page, ... }`) must
  switch to `data?.page?.title` and `data?.page?.<group>`. Otherwise they
  silently fall back to the placeholder title with no error. Check every page
  file against its final query.
- If a section component already exists in `components/`, wire it with spread props.
- Dynamic routes already follow the pattern in `patterns.md` (`new-page` wrote
  them): complete the detail query, and add `itemImage` to `BPM` when the type has
  a main image.
- **`sanity/presentation.js`:** `new-page` added each page to `PAGES` and each
  dynamic route to `mainDocuments`. You still add `siteSettings` to
  `GLOBAL_TYPES` if it exists.
- The project setup checklist already ships at `/design/checklist` (starter code:
  the page and `ProjectChecklist.js` together in `app/(site)/design/checklist/`).
  Do not recreate it on Home or link to it from anywhere else: `/design`'s own
  link disappears when the folder is removed at launch.
- Update `DARK_NAV_ROUTES` in `data/config/navigation.js` only if the design
  shows a dark-hero route on a light site (a dark site has the dark nav
  everywhere already: `siteTheme`, set by `/theme`). Ask if unsure.

Run `npm run build` and `npm run lint`. Fix what breaks. Then finish with: what was created, anything flagged, and what Jordan should check on localhost (each route loads, Studio shows the new documents, Presentation tool opens each page). Then the seed step, which is Jordan's:

1. `npm run seed -- --dry-run` shows what would be written and which drafts it would touch.
2. `npm run seed` writes it (fill-empty only; `--force` overwrites and is never the default).
3. Then `/section` for the first section, built against real data.

Do not run a real seed or `npm run dev`.

## Session end

After Phase 3, or when the session ends at a phase pause (Jordan stops, or the indicator is over 150k), per `docs/conventions/session-handoff.md`:

1. Update `docs/build-notes.md`: Pick up here (≤15 lines), Current step (which phase, which pages, which grilling round), Built, Decisions (one line each, pointing at the decision id in `docs/schema-plan.json`, the source), Open items by owner (copy questions for the client, design fixes for Alyssa), Figma calls used, Next session kickoff (the next phase, or the seed step and `/section <page> <section>`).
2. Say: "Check your context indicator: under 150k continue, over 150k start a new session." Never estimate your own context usage; ask Jordan to check the indicator.
3. Print the next-session kickoff line.

Last line: "Run `/review` for a read-only check against your answers and the house rules." Don't run it yourself.
