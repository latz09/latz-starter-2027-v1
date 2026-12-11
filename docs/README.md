# docs/

Per-client source material. Claude Code commands read from here, so nothing
gets pasted into chat. In the starter it holds only this file, the
`build-plan.md`, `build-notes.md` and `figma.json` templates, `style-guide/`, `decisions/`,
`specs/`, `conventions/`, `schemas/` and `figma-cache/` (its README only). Fill in `build-plan.md` at runbook step
A0 and the rest at the start of the build (A5.1).

`figma.json` is the one place the project keeps its Figma links (spec 16 B2):
the file, the style guide frame, the design tier, one entry per page (a link, or
desktop + mobile frames; dynamic routes keyed as written, `blog/[slug]`), each
page's sections and the shared components (both filled in by `/schema`). The
starter's copy has a `_template` line: `npm run docs` reports it as unfilled
until A5.1 fills it in and deletes the line. Shape and rules:
`conventions/figma.md`.

`figma-cache/` is the Figma store (spec 16 B3, B19): every Figma MCP result the
build reads, saved once exactly as received (`npm run figma-save`), plus reading
views made from it (`npm run figma-frames`) and each section's copy
(`<node>/copy.json`: every text string verbatim with a stable id, made by
`npm run figma-copy`). Skills read it before calling Figma;
`npm run figma-refresh` clears a changed frame. Tracked in git. Rules:
`conventions/figma-store.md`.

`reviews/` (made in a client project, not shipped) holds the design readiness
checks (spec 16 B24): `npm run design-check` writes
`reviews/<date>-design-readiness.json` and the HTML for Alyssa next to it, at
A5.1. The JSON is the source (edit nothing by hand; rerun the check); Claude
never reads the HTML. Tracked in git, so each round of fixes is on record.
It also holds `/review`'s findings (spec 16 B9): `npm run review-save` writes
`reviews/<date>-review-<scope>.json` (spec, standards and design axes; ids like
`standards-01`; internal), no HTML view until the build page's Review tab (C7).
Never edited by hand: rerun `/review`.

`build-plan.md` is the build plan (runbook A0): every page and feature marked
Standard (the starter covers it) or Custom (extra forms, payments, e-commerce,
booking, embeds, member areas), with data ownership, accounts and fees, env vars,
lead and tracking impact, the checks to do by hand before launch, and the design
tier (Essentials or Full, spec 16 S17). Its first
line is a `build-plan: template` marker: delete it once the plan is filled in.
`npm run docs` reports it as filled, still the template, or missing, and `/schema`
designs around its Custom items (or asks about custom pieces when it isn't filled in).

`build-notes.md` is the session handoff (spec 16 B11): a **Pick up here** block
(≤15 lines: current step, last commit, next action, what needs an answer) at the
top, then the current step, what's built, decisions, open items by owner (Jordan /
client / Alyssa), Figma calls used and the next session's kickoff line. Every
build skill reads the Pick up here block first and updates the file last. No
`<...>` slots, so the build-plan placeholder scan never applies. Rules:
`conventions/session-handoff.md`.

`schema-plan.json` (made in a client project by the `/schema` analysis, runbook
A5.3, not shipped) is the schema plan and its only source: pages, sections,
fields with their copy as **copy ids** into `figma-cache/<node>/copy.json` (never
retyped text) and a copy status (final / placeholder / missing / conflict), image
nodes per image field, shared components, collections, settings, decisions
(options, recommendation, answer) and questions by owner.
`npm run render-schema-plan` writes `schema-plan.md` next to it (copy text
resolved) for Phases 1-3 to read. Edit the JSON, never the markdown.

`decisions/` is not source material: it is the decision records (why the build
is the way it is), shipped with the starter. Add this client's own records from
`0100` up. See `decisions/README.md`.

`specs/` isn't source material either. It holds the starter's own specs, shipped
with it:
- `07-client-insights-spec.md`: Client Insights (Phase 1 as built, the dashboard phases still to come)
- `09-client-setup-runbook.md`: every setup and launch step, A0–A6 and B1–B6. It's the source of truth for setup.
- `10-starter-1.6.3-fixes.md`: the 1.7.0 fix list from the pre-client audit, with its decisions

`conventions/` isn't source material either. It holds the house rules Claude reads
only when a task needs them (moved out of `CLAUDE.md`, which keeps one pointer
line to each):
- `scripts.md`: every `npm run` script, its flags and who drives it
- `seo-and-assets.md`: the OG image rule, favicons, the Studio logo, cache values
- `contact-form.md`: `contactConfig`, emails, sender, spam guard, honeypot, leads
- `client-insights.md`: tracking events, sessions, referrers, the journey store
- `check.md`: what `npm run check` and `-- --launch` cover, the starter's expected result, dev pages by host
- `upgrades.md`: what to re-check on a Sanity or next-sanity upgrade
- `output-formats.md`: markdown for Claude, HTML for people, JSON as the source; schemas, the validator, render scripts
- `figma.md`: the Figma MCP server's setup, which tools are allowed, denied or unlisted, asset downloads
- `figma-store.md`: the Figma store: store first, saving exactly, truncation, refresh after Changed; copy extraction (`figma-copy`); the `figma-map` matching rules
- `session-handoff.md`: `build-notes.md`, the start and end block every build skill runs, the context-indicator rule
- `icons.md`: interface icons, brand graphics, content icons (named set + select field), photos; single-colour icons as masks

`schemas/` isn't source material either. It holds the JSON Schema (draft 2020-12)
for every JSON file type the build writes (decision 0030), the registry
`index.json` that maps file globs to schemas, and a valid and a broken example
per type. `npm run validate` and `npm run check` test the project's JSON files
against them; the Portal imports them unchanged. See `schemas/README.md`. Types
so far: the change plan (`changes/<date>-<slug>.json`, the `/change` skill),
the Figma links (`figma.json`), the Figma store's entry meta
(`figma-cache/**/meta.json`) and copy (`figma-cache/<node>/copy.json`), the
schema plan (`schema-plan.json`), the design tokens, the design readiness and
token drift checks, `/review`'s findings (`reviews/<date>-*.json`), and
`npm run report -- --json` (stdout only, so no registry row: `report.schema.json`).

`npm run docs` ignores all of these folders.

Run `npm run docs` any time to see exactly what `/schema` and `/section` will
read: the Figma links in `figma.json` (per page the desktop and mobile frames,
link or screenshot per section), the optional background docs found, the build
plan (its pages and tier compared with `figma.json`), every screenshot page and
section in order, and any screenshot whose name is wrong.

## The Figma design is the source of truth

**The Figma design is the only required input.** It is read through the
`figma.json` links first (the Figma MCP, read-only); the page screenshots, one
per section (naming below), are the fallback for anything without a link. A
`figma.json` section `key` is the screenshot name without its extension, so the
two line up. The full rule: `.claude/skills/schema/conventions.md`.

Everything else is optional background: the overview, wireframe, content draft
and design brief. They give context and suggest answers, and they are often out
of date by build time (the designer reworks sections, layout and copy in Figma
after the wireframe sells the job). So:

- **Where an optional doc disagrees with Figma, Figma wins.** `/schema` lists
  every difference in its analysis instead of following the doc silently.
- **Behavior Figma can't show** (CMS vs hardcoded, what is a collection,
  filtering, who edits what) is asked in `/schema`'s analysis, against the final
  design. A doc can suggest an answer; Jordan decides.
- **Copy priority:** final copy visible in Figma, then the content draft where
  Figma shows placeholder text, otherwise left empty and flagged.
- The overview is still the place for business info (SEO settings, later
  `/legal`), but nothing needs it to build schemas.

## What goes here

| File | Required? | What it is | From |
|---|---|---|---|
| `figma.json` | **Yes** (or screenshots) | The Figma links: file, style guide, tier, pages, sections, shared components | `npm run figma-map -- --write` at A5.1 (after Jordan confirms the page map), `/schema` for sections |
| `NN-<slug>-page-<section>.png` | fallback | The Figma design as screenshots: one per section (see below), for anything without a link | Figma export |
| `build-plan.md` | expected (A0) | Standard vs Custom items, data ownership. Not a design doc: Figma still decides layout and copy | Jordan, from the starter's template |
| `build-notes.md` | kept by the skills | The session handoff: where the build is, what's next, open items by owner | The build skills, from the starter's template |
| `overview.html` | optional | Scope, pages, collections, client context | Overview generator (chat) |
| `wireframe.html` | optional | Page structure, suggested CMS vs hardcoded | Wireframe generator (chat) |
| `content-draft.html` | optional | The wireframe with the first copy written out | Jordan |
| `design-brief.html` | optional | Design direction | Design brief generator (chat) |

The four background docs are matched by keyword in the filename
(`overview`, `wireframe`, `content`, `brief`), case-insensitive, and can be
`.html`, `.md`, `.txt` or `.pdf`. So `updated-wireframe-with-pre-launch-page.html`
still reads as the wireframe and `home-content-draft.html` as a content draft.

- A file goes to the first keyword it matches, with `content` first: so
  `wireframe-content-draft.html` is a content draft, not the wireframe.
- Overview, wireframe and brief: if two files match one keyword, the newest is
  used. **Content drafts: every match is read** (one per page is fine).
- Don't use `copy` in a name: it would match "Copy of wireframe" downloads.

The style guide goes in `docs/style-guide/` instead (that is `/theme`'s input);
`/schema` and `/section` ignore that folder.

## Screenshot naming

**One screenshot per section**, named:

```
NN-<page-slug>-page-<section-name>.ext
```

```
01-home-page-landing-hero.png     02-home-page-intro.png
01-about-page-story.png           02-about-page-team.png
01-agendas-minutes-page-documents.png
```

| Part | Rule |
|---|---|
| `NN` | Two digits. **Restarts per page.** Sets the section's order on that page, top to bottom. Insert a section = renumber one page, not the whole site. |
| `-page-` | **Required**, and the divider. The page slug is everything before the first `-page-`, the section name everything after. So a slug can't contain the word "page" (use `landing`, not `landing-page`). |
| `<page-slug>` | Picks the page and schema type: `home` → `/` + `homePage`; `agendas-minutes` → `/agendas-minutes` + `agendasMinutesPage`. |
| `<section-name>` | Becomes the schema group (`landing-hero` → `landingHero`), the component (`<LandingHero/>`), and the `/section` argument (`/section home landing-hero`). |
| ext | `png`, `jpg`, `jpeg` or `webp`. |

Rules enforced by `npm run docs` (and by `/schema`):

- A screenshot that doesn't match the pattern is reported, not guessed at.
- Section names must be **unique per page**.
- A section can't be named `title` or `seo` (they collide with schema fields).
- Screenshots must not contain Figma comment pins (numbered circles) or other
  annotation UI. `/schema` flags them and leaves them out.

`/section` also takes a loose section name: `/section home hero` finds
`landing-hero` when it's the only match. If it's ambiguous it lists the page's
sections.

## Seed files: the copy that goes into Sanity

`docs/seed/` holds the page copy as JSON, and `npm run seed` writes it into Sanity
as real, **published** documents. (`initialValue` only pre-fills a form when a
document is first created in Studio, and someone still has to open and publish
every page. Seeding fixes both.) `/schema` writes the files in Phase 1: the copy
by `npm run seed-copy`, straight from `docs/figma-cache/<node>/copy.json` through
the copy ids in `docs/schema-plan.json` (byte for byte, never retyped; `--check`
proves it still matches), the rest by hand (content draft where Figma shows
placeholder text). By hand: fill them in yourself and run the same script.

```
docs/seed/home.json            a page singleton, named by page slug (home -> homePage)
docs/seed/navigation.json      any other singleton: add "_type": "navigation"
docs/seed/testimonials.json    a top-level array = a list of documents, each with
                               "_type" and a stable "_id"
```

Keys are the schema's field names. Paragraph arrays are JSON arrays of strings,
CTAs are `{ "label", "url" }`, and arrays of objects get a stable `_key` added.
Missing copy: **leave the key out** (never `""`, never lorem ipsum) and add a
`"_todo": "..."` note: any key starting with `_` (other than `_type`, `_id`,
`_key`, `_ref`) is a note that the seed ignores but lists. Full shape and examples:
`.claude/skills/schema/seed.md`. `npm run seed -- --init <slug>` writes a skeleton
for a page.

### Running it (Git Bash, from the client folder)

```bash
npm run seed-copy                        # the copy from the schema plan (rerun any time; keeps your other keys)
npm run seed -- --init home              # skeleton from the screenshot sections (never overwrites)
npm run seed -- --dry-run --offline      # check the files: no network, no token
npm run seed -- --dry-run                # read Sanity, show exactly what would be written
npm run seed                             # write it
npm run seed -- home about               # only those files
npm run seed -- --force                  # overwrite the fields in the files (asks nothing: be sure)
```

Put `--dry-run` first when combining flags. It reads the project ID, dataset and
`SANITY_API_TOKEN` from `.env.local` itself and never prints the token.

**Safe by default.** It only fills what is empty and never overwrites an edit made
in Studio. A field is empty if it is missing, blank, `[]`, or an object with
nothing in it. An array that already has anything in it is left alone entirely.
If a document has an unpublished **draft** in Studio, the draft's empty fields are
filled too (so Studio's draft doesn't hide the seeded copy), and the output lists
every draft it touched: those show as unpublished changes until you publish or
discard them. `--force` overwrites the fields present in the file (never deletes
others). **Images are skipped** in this version: `{ "$image": "..." }` markers
are counted and listed, and the image slots are filled in Studio. Re-running is
safe: once everything is filled, a dry run says "nothing to do", which is also how
to check whether the copy is in Sanity.

## Who reads what

| Command | Reads |
|---|---|
| `/theme` | The Figma style guide (`styleGuide` in `docs/figma.json`, through `docs/figma-cache/`), or `docs/style-guide/` screenshots without a link → `docs/style-guide/tokens.json` (`docs/schemas/tokens.schema.json`), and the guide's buttons → `components/ui/buttonStyles.js` (decision 0026) |
| `/schema` | **the Figma design** (`docs/figma.json` and the store; every page screenshot without a link, one schema group per section, in order); `build-plan.md` (asks about custom pieces when it's missing or still the template); `seo-plan.json` if it exists; optional: overview, wireframe, content drafts, design brief. The analysis writes the section map into `figma.json`, `figma-cache/<node>/copy.json` (`npm run figma-copy`) and `schema-plan.json` (+ `schema-plan.md`); Phase 1 writes `docs/seed/`. |
| `npm run seed` | `docs/seed/*.json` (and `.env.local`) |
| `/section` | the one screenshot for the section; optional: the design brief |
| `npm run report` | `docs/figma.json` `sections` (which pages and sections to expect, in order; the screenshot names when a page has none) and `docs/seed/*.json` (copy state, open `_todo` notes) |
| `/review` | `schema-plan.json` (the section's entry) and `figma-cache/` (design context, `screenshot.png`) through `npm run review-context`; `npm run report`; writes `reviews/<date>-review-<scope>.json` |
| `/retro` | `docs/decisions/` (to number a client record `0100+`) |
| `/promote` | nothing here |

## Rules

- The Figma design is the final design. When any optional doc disagrees with it
  (structure, order, copy), Figma wins and `/schema` reports the difference.
- Client data in here is the client's. Don't copy it into the starter;
  `/promote` strips it.
- Keep the folder in the client repo so the build is reproducible from one
  clone. Large images are fine; export at 1x if the repo gets heavy.
