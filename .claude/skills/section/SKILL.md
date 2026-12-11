---
name: section
description: Client projects only. Build one section component from its schema-plan entry and the Figma store (Figma read only for what's missing) against the page's real query data.
disable-model-invocation: true
argument-hint: "<page slug> <section name>, e.g. home hero"
---

# /section

Builds one section component at a time. Follow `CLAUDE.md` and `components.md` (next to this file: Section and the section-spacing rule, ButtonLink, PhoneButton, SanityImage, PortableText, Logo, icons) for every convention. `$ARGUMENTS` is the page slug and the section name. If either is missing or ambiguous, ask once.

**Everything comes from files.** The skill must work in a fresh session or
inside a worker (B21) with no conversation history: the plan, `figma.json`, the
Figma store and the code are the only inputs. Never rely on something said
earlier in a chat.

## Guard

Read `package.json`. If `name` is `latz-starter`, stop and say: "/section is for client projects. This is the starter, and only /promote edits it." Do nothing else.

## Session start

Targeted reads only (`docs/conventions/session-handoff.md`): the **Pick up here** block of `docs/build-notes.md` (Read with `limit: 25`), this page's entry in `docs/figma.json`, this section's entry in `docs/schema-plan.json` (grep its key, read that range), and from `docs/build-plan.md` only a Custom item this section touches. Missing or still a template: say so in one line and carry on.

## 1. Read before writing

Do all of this first, silently:

- **The plan entry** in `docs/schema-plan.json` (the only source; never the
  whole file, never `schema-plan.md` as input when the JSON is there). Run
  `npm run docs` to match a loose name (`/section home hero` finds
  `01-home-page-landing-hero`), then grep that `key`. It gives `node`,
  `mobileNode`, `group`, `component`, `shared`, and `fields`: names, types, copy
  ids, image nodes. Build only the fields it lists. No entry for this section:
  stop and say so; the fix is the `/schema` analysis, never a guess.
- **`docs/figma.json`:** `file` (the file key), `tier`, the page's `desktop` and
  `mobile` frames, this section's `node` / `mobileNode`, and `shared` (each
  shared component with the node it is drawn from).
- **The Figma store first** (`docs/conventions/figma-store.md`): for the node
  and the mobile node, `docs/figma-cache/<node>/` (`01.txt`... the design
  context, `copy.json`, `screenshot.png`, `meta.json`), and
  `docs/figma-cache/frames/<page frame>.md` (the reading view) for structure.
  **View the screenshot** of each node: it is the visual target. Never read a
  saved canvas or its reading view whole. Call Figma only for what is missing
  (section 2).
- **Data contract:** the page file `app/(site)/<slug>/page.js` (Home's is `app/(site)/page.js`) and its query in `data/queries/`. The query is the source of truth for field names; it should match the plan's fields. Read the section's schema group in `sanity/schemaTypes/`. If a component stub already exists, read it and cross-check its props against the query: stubs drift.
- **This client's real design system, never the starter's or another client's:**
  - `tailwind.config.js`: the actual color slot hexes, `maxWidth`, `screens`, spacing keys (with the `@gen:spacingExtra` steps), radius keys, named aspect ratios.
  - `app/globals.css`: grep every `.text-*` / `.hero-title` class you plan to use. Use only what is defined.
  - `utils/cms/getSanityImageUrl.js`: current `IMAGE_PRESETS` (usually empty or partial).
  - `components/ui/buttonStyles.js` (the button look, decision 0026): if line 1 still says `STARTER TEMPLATE BUTTON`, flag it: "The buttons aren't styled for this client yet (/theme's button step)." Use the existing variants meanwhile and say the button styling is provisional.
  - `app/layout.js`: how fonts are wired, in case the section depends on a font.
- **Shared components:** the plan's `sharedComponents` (approved in `/schema`'s
  analysis) and this section's `shared` ids. If this section uses one, reuse it
  from `components/ui/` when it exists; if it doesn't exist yet, build it there
  now (generic props, no section-specific copy) from the node `figma.json`
  `shared` names, and use it. Don't make a section-local copy of a listed
  pattern. Scaffold it with `npm run new-section -- --shared <Name>`: one stub in
  `components/ui/`, placed on every page that uses it. A whole band (a CTA strip)
  stays where it was placed; a part (a card) moves out of the page file into the
  section that holds it.
- Other existing components in `components/` worth reusing (headings, cards, graphics, `components/icons/`). Reuse before creating.

**No `figma.json` (a screenshots-only project):** the section's screenshot
`docs/NN-<slug>-page-<section>.ext` replaces the store (`npm run docs` finds it;
build only what it shows; none for the page: stop and ask Jordan for one). The
plan, data and design-system reads stay the same.

## 2. Figma reads: only what the store lacks

- `create_session` once per session with `figma.json`'s file key; pass its
  `sessionId` on. Don't load Figma's own design-to-code skill
  (`docs/conventions/figma.md`): its rules are in section 3.
- **The smallest node that answers:** the section frame, never the page; a card
  or a child frame when the section result is cut or sparse.
- **`get_design_context` with `excludeScreenshot: true`**, saved with
  `npm run figma-save -- get_design_context <node> <result file>`. Then
  **`get_screenshot` on the same node**, saved right after with
  `npm run figma-save -- get_screenshot <node> <result file>` (the URL is
  short-lived). An inline result is never saved: read a smaller node.
- Desktop node and mobile node, each its own pair, when the plan has a
  `mobileNode`. After a new design context, run `npm run figma-copy -- <node>`
  only if the plan points at it (normally the analysis already did).
- Count every call for the summary and the build notes. `send_feedback` is
  denied: a correction to a Figma result goes in the summary instead.

## 3. Figma rules (folded in from Figma's own skill)

From Figma's official design-to-code skill
(`skills/figma-design-to-code/SKILL.md` in the `figma/mcp-server-guide` repo;
read Dec 10, 2026, as `/theme` did), in our words, for a section:

1. **The screenshot is the target, never the source.** Values (sizes, gaps,
   colours, type) come from the saved design context; the screenshot is what
   the result must look like, and never an asset in code. (Figma's skill asks
   for the screenshot inside `get_design_context`; we read it separately because
   of the 200-token cap.)
2. **A sparse or cut result is not built from.** Match its child nodes to the
   screenshot, read the visible children, save each; never fill gaps from the
   picture.
3. **The returned code is a reference.** It is a static prototype with absolute
   positions: rebuild it as flex / grid in this project's layout, make links,
   buttons and fields real, and map every class onto the six slots, the type
   classes and the spacing keys. Never paste its classes or arbitrary values.
4. **Reuse the project first:** `Section`, `ButtonLink`, `PhoneButton`,
   `SanityImage`, `PortableText`, the shared components, `components/icons/`,
   the theme's tokens. Change a shared component only when it can't express the
   design. A Code Connect mapping (Full tier, if any) names the component to
   reuse.
5. **Assets exactly as designed.** A static image or SVG goes in the slot the
   design puts it, downloaded with `npm run figma-asset -- <url> <path>`; never
   redrawn, traced, inlined as path data, or swapped for a look-alike (only an
   exact match already in the project). No temporary Figma URL left in code. Size
   an SVG's wrapper; don't override its root width / height. CMS images stay
   dynamic (`SanityImage` from the query), never downloaded into `public/`.
6. **Check only what you built.** Note a mismatch outside this section, don't fix
   it. Every visible static asset: the file isn't empty, it is in the right slot,
   at the right size and proportion.

## 4. Build

- **Scaffold first:** `npm run new-section -- <slug> <section>` creates
  `components/sections/<Page>/<Comp>.js` (Section wrapper stub), imports it into
  the page file and places `<Comp />` (at the end of the page for now: move it to
  the plan's order). Idempotent. A dynamic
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
- **Frames → breakpoints:** desktop and mobile frames both exist: build both,
  mobile first, the desktop layout at the breakpoint from `screens`. Desktop
  only: a stacked mobile layout (columns stack in reading order, images full
  width). **No tablet frame** (the usual case): choose the in-between layout
  yourself (where columns start, what wraps) and say which in the summary.
- **Snaps:** a Figma value that isn't in the scale snaps to the nearest key;
  list every snap (Figma value → key). No arbitrary values (`p-[37px]`). A size
  that repeats across sections and has no key: stop and suggest adding it to the
  scale through `/theme`, don't snap it silently.
- **Section spacing:** the one rule in `components.md` (same background shares
  one gap; a background change, image background or full-bleed image keeps both
  paddings; background unknown → keep both and list it).
- Wrap in `<Section>`: `as='header'` for the page hero, `bg` for full-bleed color, `py` for the spacing rule or an override, `className` for layout. Do not edit `Section.js`.
- **Copy only through the plan's fields.** Every word on the page comes from the
  Sanity field the plan defines for it; no literal copy in a component, not even
  as a fallback. `copy.json` is for checking the seeded text, never imported. The
  only literal strings are fixed interface labels the plan's decisions mark
  hardcoded. A field the design needs and the plan / query lacks: stop and tell
  Jordan which (suggest the `/schema` analysis or a manual schema edit), never
  invent it.
- `<ButtonLink>` for every CTA, with an explicit `variant`. Read `VARIANTS` in `components/ui/buttonStyles.js` and pick one that contrasts with the section background: on a `bg-primary` band, `primary-on-dark` is primary on primary and disappears. `tertiary-*` is a text link with an arrow unless `/theme` changed it. Never copy button classes into a component or edit `ButtonLink.js`; a server component that needs the look imports `VARIANTS`/`BUTTON_BASE`/`Arrow` from `buttonStyles.js`. A call button is `<PhoneButton>` (number from SEO Settings, see `components.md`), never a `ButtonLink` to `tel:`.
- `<SanityImage>` for every CMS image (the plan's `imageNodes` say which layer is which field): fixed-frame slot gets a named `IMAGE_PRESETS` entry (one per component), variable-aspect slot gets `customSize` from source metadata. `fill` only inside a `relative` box with a height. Real `alt` text from the field.
- **Rich text** (plan type `richText`): `<PortableText value={...} />`, never a second renderer.
- **Icons and graphics:** `docs/conventions/icons.md`. Interface icons in code,
  brand graphics in `public/images/brand/`, content icons (plan type `icon`) from
  the named set, photos as Sanity images. A single-colour icon or shape is a
  mask with a colour slot; assets through `figma-asset`.
- One `h1` per page. The hero uses `h1`, every other section starts at `h2`; an outline level and its look can differ (`<h2 className='text-h3'>`).
- Type: `h1`-`h6` plus only the `.text-*` classes confirmed in this client's `globals.css`. Color: only the six slots. Spacing: literal-rem keys from the config. No literal `py-${n}`.
- Strings from the CMS used in comparisons: `stegaClean()`.
- **Accessibility:** the C1 rules once they exist; until then semantic tags,
  real `alt`, link and button text that makes sense alone, and the focus style
  from `globals.css` left alone.
- **Motion is not built from Figma.** It comes from Jordan per project (Alyssa
  describes it in a Figma comment with an example URL); never invent it. When it
  is asked for: Framer Motion, a `prefers-reduced-motion` override, marquees
  hover-to-pause.

## 5. Verify and hand off

Run `npm run build` and `npm run lint`. Fix what breaks. Never run `npm run dev`.

Then run `npm run report -- <slug>` and show its output for this page as-is
(a dynamic route is not covered by the report yet: say so and skip this).
This section should read `done`. If it doesn't, or the page shows a trap, fix
it or say why not. The report, not your own summary, is what says what got built.

Finish with a short note:

- Files created or changed (say which shared component you built or reused, and every asset downloaded).
- **Layout:** which frames were used (desktop + mobile, or stacked mobile), the in-between layout chosen with no tablet frame, every snap (Figma value → key), and the spacing rule applied (a section whose background couldn't be told, listed).
- **Figma calls used** (tool + node), or "none: store only".
- Anything flagged (provisional button, missing field, a preset you added, a class you avoided because it is not defined, a correction to a Figma result, a mismatch outside this section).
- **What to check on localhost:** the route to open, what should match the screenshot (layout, spacing, type, image crops), the breakpoints that matter for this section (mobile and the widest design width), and the hover states. If the section is editable, check it in the Presentation tool.

## Session end

Per `docs/conventions/session-handoff.md`:

1. Update `docs/build-notes.md`: Pick up here (≤15 lines), Current step (page and section), Built, Decisions, Open items by owner (a missing field for Jordan, a design question for Alyssa), Figma calls used, Next session kickoff (the next section in `npm run report` order, e.g. `/section home intro`).
2. Say: "Check your context indicator: under 150k continue, over 150k start a new session." Never estimate your own context usage; ask Jordan to check the indicator.
3. Print the next-session kickoff line.

Last line: "Run `/review` for a read-only check against your request and the house rules." Don't run it yourself.
