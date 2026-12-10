---
name: section
description: Client projects only. Build one section component from the Figma design (its screenshot in docs/) against the page's real query data.
disable-model-invocation: true
argument-hint: "<page slug> <section name>, e.g. home hero"
---

# /section

Builds one section component at a time. Follow `CLAUDE.md` and `components.md` (next to this file: Section, ButtonLink, PhoneButton, SanityImage, Logo) for every convention. `$ARGUMENTS` is the page slug and the section name. If either is missing or ambiguous, ask once.

## Guard

Read `package.json`. If `name` is `latz-starter`, stop and say: "/section is for client projects. This is the starter, and only /promote edits it." Do nothing else.

## Session start

Targeted reads only (`docs/conventions/session-handoff.md`): the **Pick up here** block of `docs/build-notes.md` (Read with `limit: 25`), this page's entry in `docs/figma.json`, this section's part of `docs/schema-plan.md` when it exists, and from `docs/build-plan.md` only a Custom item this section touches. Missing or still a template: say so in one line and carry on.

## 1. Read before writing

Do all of this first, silently:

- **The section in the Figma design** (today: its screenshot, one per section,
  `docs/NN-<slug>-page-<section>.ext`; the Figma design is the source of truth, and
  an optional doc that disagrees with it loses). Run
  `npm run docs` to see the page's sections; `$ARGUMENTS`'s section name can be
  loose (`/section home hero` finds `landing-hero`). **View that one screenshot**
  and build only what it shows. If the Figma design has no screenshot for the page,
  stop and ask Jordan to add one. Ignore Figma comment pins. Read the design brief
  (matched by `npm run docs`) for design intent if it exists; it is background,
  Figma wins.
- **Figma store:** when the section is read through the Figma MCP, look in
  `docs/figma-cache/<node>/` first and save a new `get_design_context` with
  `npm run figma-save`; never edit an entry. Rules: `docs/conventions/figma-store.md`.
- **Data contract:** the page file `app/(site)/<slug>/page.js` (Home's is `app/(site)/page.js`) and its query in `data/queries/`. The query is the source of truth for field names. Read the section's schema group in `sanity/schemaTypes/`. If a component stub already exists, read it and cross-check its props against the query: stubs drift.
- **This client's real design system, never the starter's or another client's:**
  - `tailwind.config.js`: the actual color slot hexes, `maxWidth`, spacing keys, radius keys.
  - `app/globals.css`: grep every `.text-*` / `.hero-title` class you plan to use. Use only what is defined.
  - `utils/cms/getSanityImageUrl.js`: current `IMAGE_PRESETS` (usually empty or partial).
  - `components/ui/buttonStyles.js` (the button look, decision 0026): if line 1 still says `STARTER TEMPLATE BUTTON`, flag it: "The buttons aren't styled for this client yet (/theme's button step)." Use the existing variants meanwhile and say the button styling is provisional.
  - `app/layout.js`: how fonts are wired, in case the section depends on a font.
- **Shared components:** the "Shared components" list in the "Client project"
  section of `CLAUDE.md` (approved in `/schema`'s analysis). If this section uses
  one, reuse it from `components/ui/` when it exists; if it doesn't exist yet,
  build it there now (generic props, no section-specific copy) and use it. Don't
  make a section-local copy of a listed pattern. When `docs/figma.json` `shared`
  lists it, scaffold it with `npm run new-section -- --shared <Name>`: one stub in
  `components/ui/`, placed on every page that uses it. A whole band (a CTA strip)
  stays where it was placed; a part (a card) moves out of the page file into the
  section that holds it.
- Other existing components in `components/` worth reusing (headings, cards, graphics). Reuse before creating.

## 2. Build

- **Scaffold first:** `npm run new-section -- <slug> <section>` creates
  `components/sections/<Page>/<Comp>.js` (Section wrapper stub), imports it into
  the page file and places `<Comp />` in screenshot order. Idempotent. A dynamic
  route works by its screenshot slug (`blog-slug`) or route key (`"blog/[slug]"`):
  folder `BlogSlug`, and the page's data is the one item. Then build
  the real component in that file. `.js` only, default export. **Delete the
  `// @stub new-section` first line** once it is real: `npm run report` reads it
  to tell a stub from a built section.
- **Spread props:** the page spreads the schema group (`<Hero {...hero} />`) and
  the component destructures named props. `new-section` places a bare `<Comp />`;
  you add the spread and destructure the group from the query data. Check the
  query's shape and use one form, never both: standalone query
  `const { hero } = data || {}`; compound query (`{ page, <collection> }`)
  `const { hero } = data?.page || {}`, with the collection passed as its own
  prop next to the spread. Once the hero section is built, remove the page's
  whole placeholder: on Home that is the `<Section as='header'>` with the `<h1>`
  and the dev-only "Start here" link (leaving it gives two `<header>`s); on other
  pages, the placeholder `<h1>` and its wrapper.
- Wrap in `<Section>`: `as='header'` for the page hero, `bg` for full-bleed color, `py` only to override the default, `className` for layout. Do not edit `Section.js`.
- `<ButtonLink>` for every CTA, with an explicit `variant`. Read `VARIANTS` in `components/ui/buttonStyles.js` and pick one that contrasts with the section background: on a `bg-primary` band, `primary-on-dark` is primary on primary and disappears. `tertiary-*` is a text link with an arrow unless `/theme` changed it. Never copy button classes into a component or edit `ButtonLink.js`; a server component that needs the look imports `VARIANTS`/`BUTTON_BASE`/`Arrow` from `buttonStyles.js`. A call button is `<PhoneButton>` (number from SEO Settings, see `components.md`), never a `ButtonLink` to `tel:`. `<SanityImage>` for every CMS image: fixed-frame slot gets a named `IMAGE_PRESETS` entry (one per component), variable-aspect slot gets `customSize` from source metadata. `fill` only inside a `relative` box with a height. Real `alt` text.
- One `h1` per page. The hero uses `h1`, every other section starts at `h2`.
- Type: `h1`-`h6` plus only the `.text-*` classes confirmed in this client's `globals.css`. Color: only the six slots. Spacing: literal-rem keys from the config. No literal `py-${n}`.
- Strings from the CMS used in comparisons: `stegaClean()`.
- Motion: Framer Motion, restrained. Marquees get a reduced-motion override and hover-to-pause.
- If the design needs something the data does not have (a field missing from schema or query), do not invent it and do not hardcode CMS content. Stop and tell Jordan which field is missing, and suggest `/schema` or a manual schema edit.

## 3. Verify and hand off

Run `npm run build` and `npm run lint`. Fix what breaks. Never run `npm run dev`.

Then run `npm run report -- <slug>` and show its output for this page as-is
(a dynamic route is not covered by the report yet: say so and skip this).
This section should read `done`. If it doesn't, or the page shows a trap, fix
it or say why not. The report, not your own summary, is what says what got built.

Finish with a short note:

- Files created or changed (say which shared component you built or reused).
- Anything flagged (provisional button, missing field, a preset you added, a class you avoided because it is not defined).
- **What to check on localhost:** the route to open, what should match the screenshot (layout, spacing, type, image crops), the breakpoints that matter for this section (mobile and the widest design width), and the hover or motion states. If the section is editable, check it in the Presentation tool.

## Session end

Per `docs/conventions/session-handoff.md`:

1. Update `docs/build-notes.md`: Pick up here (≤15 lines), Current step (page and section), Built, Decisions, Open items by owner (a missing field for Jordan, a design question for Alyssa), Figma calls used, Next session kickoff (the next section in `npm run report` order, e.g. `/section home intro`).
2. Say: "Check your context indicator: under 150k continue, over 150k start a new session." Never estimate your own context usage; ask Jordan to check the indicator.
3. Print the next-session kickoff line.

Last line: "Run `/review` for a read-only check against your request and the house rules." Don't run it yourself.
