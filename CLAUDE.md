@AGENTS.md

# How Latz builds a client site

This file is two things at once: the plain-language rules of how Latz Web Design
builds a client site, and the instructions Claude Code follows in this repo. Read
it as a handbook. Anything here that sounds like a rule for Claude is also just
how the build works, and you can do every step by hand.

The stack: Next 16 (App Router, Turbopack), React 19, next-sanity 13, Sanity 6
embedded at `/latz-studio`, Tailwind 3.4, Framer Motion 12. Everything is `.js`,
never `.ts`. Read the real files before writing: they are the source of truth,
this file is only the rules.

## The per-client order

Every client goes in this order. The step IDs are the setup runbook's
(`docs/specs/09-client-setup-runbook.md`, the source of truth for setup; START-HERE,
HANDBOOK and README use the same IDs). A2–A4 (Resend account, GitHub, Vercel dev
project on `<slug>.latzwebdesign.com`) and Part B are Jordan's, in the runbook.
Each build step has a command, and a skill that drives it when Claude is doing the
work:

0. **A0. Plan the build** — before A1 and the proposal: mark each page and feature
   Standard (the starter covers it) or Custom (extra forms, payments, e-commerce,
   booking, embeds, member areas), with data ownership, accounts and fees, env
   vars, lead/tracking impact and manual launch checks. Saved as
   `docs/build-plan.md` (the starter ships the template) plus a summary under
   "Client project" below. `/schema` reads both. Client-specific: a Custom item
   becomes Standard only through `/promote`, once a second client needs it.
1. **A1. `npm run new-client -- --name "..." --domain ...`** — make the project (own
   repo, own Sanity org/project). Run once, from your local starter clone.
2. **A5.2 `/theme`** — turn the style guide into the design system: colors, type and
   buttons. Drop the style guide screenshots in `docs/style-guide/`; it writes
   `docs/style-guide/tokens.json`, runs `npm run theme`, then styles
   the button variants in `components/ui/buttonStyles.js` from the guide's buttons (pausing for review after
   the tokens and after the buttons).
3. **A5.2 Check `localhost:3000/design`** — confirm the buttons, colors and type look
   right before building anything.
4. **A5.3 `/schema`** — from the Figma design in `docs/` (screenshots; overview,
   wireframe, content draft and brief are optional background), build the Sanity
   schemas, queries and page files.
   `/schema` also writes the page copy into `docs/seed/` (Phase 1).
5. **A5.4 `npm run seed -- --dry-run`, then `npm run seed`** — put that copy into
   Sanity as published content (fill-empty only, never overwrites Studio edits).
   Jordan runs the real one, after `/schema`'s Phase 3.
6. **A5.5 `/section home landing-hero`** — build each section component, one at a
   time, against the real data (now with real content to look at). Check it on
   localhost, `/review`, fix what matters; `/retro` at the end of the session.
7. **A5.6** per-client settings (`npm run check` shows what's open during the
   build), **A6** the sending domain (`npm run email-domain`, Jordan), then
   launch: B1 transfer, B2 Neon, B3 domain/site URL/`CLIENT_EMAIL`/CORS, and only
   then **B4 `npm run check -- --launch`**, then the off-machine steps it lists.

Anything mechanical in there is a **script**, so you can run the same steps
without Claude. The skills call the scripts for the boilerplate and only do the
judgment (reading designs, choosing fields, building sections).

## The scripts

| Command | What it does | Driven by |
|---|---|---|
| `npm run theme` | Style guide → `tailwind.config.js`, `globals.css`, `layout.js`, `/design`, the contact emails' colors. Reads `docs/style-guide/tokens.json`. `-- --init` writes a blank one. | `/theme` |
| `npm run icons` | Square brand mark (`public/images/logos/brand-mark.png` or `.svg`, `-- --src` overrides) → `app/favicon.ico`, `app/icon.png` (512), `app/apple-icon.png` (180, the tile), and the Studio logo `public/cms/client-logo.png` (the tile, rounded; points `branding.logoUrl` at it while it is the placeholder). Tile: a transparent mark on the first theme color with 3:1 against it, a solid mark as is. Idempotent; sharp from Next. | by hand (A5.6) |
| `npm run docs` | Shows what `/schema` and `/section` will read in `docs/`: the Figma design (pages, sections), the optional background docs found (overview, wireframe, content draft, brief), the build plan (`docs/build-plan.md`: filled, still the template, `<...>` placeholders left, or missing), and any mis-named screenshot. `-- --json` for the skills. | `/schema`, `/section` |
| `npm run new-page -- <slug>` | Stub schema + query + page file, registered in `index.js`, `structure.js`, `presentation.js`. | `/schema` |
| `npm run remove-page -- <slug>` | Reverses new-page (files, the page's section components, registration). Leaves navigation content alone. | `/schema` |
| `npm run new-section -- <page> <section>` | Component stub with the Section wrapper, imported and placed in the page. | `/section` |
| `npm run seed -- --dry-run` | Shows what the copy in `docs/seed/*.json` would write into Sanity, and which Studio drafts it would touch. Reads Sanity, writes nothing. `-- --dry-run --offline` checks the files only (no network, no token). | `/schema` (offline only) |
| `npm run seed` | Writes `docs/seed/*.json` into Sanity as **published** documents. Fill-empty only: never overwrites a Studio edit. `-- <slug>` seeds one file, `-- --force` overwrites (Jordan's call), `-- --init <slug>` writes a skeleton. Reads `.env.local` itself. | by hand (Jordan) |
| `npm run report` | What is actually built, from the real files: per page, each section's schema group, query projection, component (stub or real), page wiring, copy state, and traps (a compound query read as `data?.title`). `-- <slug>` for one page, `-- --json`. Read-only. | `/section`, `/review` |
| `npm run check` | Pre-launch check during the build (see below). | by hand |
| `npm run check -- --launch` | The same check for launch day (runbook B4): every launch item blocks (build plan filled in, journey store, honeypot, www site URL, `CLIENT_EMAIL` not the Resend login, `email.fromDomain` verified in Resend, leads counted and not publicly readable, real business name matches SEO Settings, privacy date, SEO Settings email not `@latzwebdesign.com`, SEO cache at 300, page cache 60, favicon set, SEO Settings OG image). Reads only, never prints values. | by hand |
| `npm run email-domain` | Final review: adds `mail.<domain>` to the client's Resend account and prints the DNS records. `-- --verify` checks them and, once verified, writes `email.fromDomain` in `data/config/contact.js`. Needs a full-access `RESEND_API_KEY`. | by hand (Jordan): writes to Resend and contact.js |
| `npm run insights-db -- --dry-run` | Prints the SQL for the Client Insights journey tables. Connects to nothing. | by hand |
| `npm run insights-db` | Creates the journey tables in the client's Neon Postgres (`CREATE ... IF NOT EXISTS`, safe to rerun). Reads `DATABASE_URL` from `.env.local` itself. | by hand (Jordan) |
| `node scripts/check-icon.mjs <names>` | Confirms `@sanity/icons` names exist before you import them. | `/schema` |
| `npm run bump -- <patch\|minor\|major> "<line>"` | **Starter only.** Version bump + CHANGELOG entry. | `/promote` |
| `npm run new-client -- --name "..."` | **Starter only.** Create a client project. | by hand |

**The Figma design is the source of truth** (screenshots today, the Figma MCP
later). It is the only required input. The overview, wireframe, content draft and
design brief are optional background: where one disagrees with Figma, Figma wins
and `/schema` lists the difference. Behavior Figma can't show (CMS vs hardcoded,
collections, filtering, who edits what) is asked in `/schema`'s analysis and
Jordan decides. Copy priority: final copy in Figma, then the content draft where
Figma shows placeholder text, otherwise empty and flagged.

Screenshots follow one convention: **one per section**,
`NN-<page-slug>-page-<section-name>.ext`, NN restarting per page. The slug picks
the page, the section name becomes the schema group (`landingHero`) and component
(`<LandingHero/>`), NN sets the order. See `docs/README.md`.

## Working rules

- Jordan runs `npm run dev` in his own terminal. Never start it. Edit files, then
  run `npm run build` and `npm run lint` yourself and fix what they report.
- After every Edit/Write of a `.js`/`.mjs`/`.jsx` file, a hook
  (`scripts/hooks/lint-edited.mjs`) runs `eslint --fix` on it and hands back any
  remaining ESLint errors. Fix them before moving on.
- Before every Bash/PowerShell command, a hook (`scripts/hooks/git-guard.mjs`)
  blocks `git push`, `reset --hard`, `clean -f`, `branch -D`, `checkout .` and
  `restore .` in any shape (`git -C`, chained, `bash -c`, `$( )`). When it
  blocks, don't retry another form: tell Jordan the command and why. The deny
  rules stay as a second layer.
- Never push, never deploy, never run `vercel`. Vercel deploys on push and Jordan
  pushes. Commit only when asked.
- Never read `.env*` files (`.env.example` is fine). Never put tokens in code.
- **Seeding is Jordan's step.** Claude may run `npm run seed -- --dry-run ...` (always
  `--dry-run` first, so the one allow rule covers `--dry-run --offline` too) but
  never a real `npm run seed` or `--force`: those write to Sanity and prompt.
  (A phone approval of the exact command with plain Allow counts as Jordan
  running it: see Working habits, Remote Control.) `npm run seed` reads `SANITY_API_TOKEN` from `.env.local` itself; Claude still
  never reads it. `npm run seed -- --init <slug>` is also allowed: it only writes
  a local skeleton in `docs/seed/` and never touches Sanity.
- **The journey store is Jordan's too.** Claude may run
  `npm run insights-db -- --dry-run` but never the real `npm run insights-db`
  (it writes to the client's database and prompts). Claude never reads
  `DATABASE_URL` or `CRON_SECRET`.
- **Run commands with the Bash tool (Git Bash)**, not PowerShell: the allow and
  ask rules are written for Bash (PowerShell copies exist only as a fallback).
- **Run every command exactly as a skill or this file writes it**, with nothing
  appended or chained (no `2>&1`, no `; echo $?`, no `&&`). The Bash tool already
  returns stderr and the exit code; a decorated command misses the allow rules
  and prompts.
- Windows + Git Bash: no `tar`, no bash-only syntax in commands Jordan will run,
  no spawning `npm`/`npx` from Node without a shell. In scripts use Node APIs
  (`node:fs`, `node:path`), not shell tools.
- **The starter is edited only through `/promote`.** If `package.json` name is
  `latz-starter`, you are in the starter, not a client project. Never edit or
  commit in the starter in a normal session, even to fix an obvious bug: that is
  what `/promote` is for (it ports the fix generically and bumps the version).
  The only exception is a release build on Jordan's explicit instruction
  (`docs/decisions/0010`). `/theme`, `/schema`, `/section`, `/retro` and the
  file-writing scripts (`npm run theme`, `new-page`, `new-section`,
  `remove-page`, `seed`) refuse to run here.
- **Keep `HANDBOOK.html` current.** When a skill, script, hook, permission or
  flow step changes, update `HANDBOOK.html` in the same change. (`npm run bump`
  warns when it doesn't mention a skill or npm script.)
- **Read `docs/decisions/` before changing anything structural.** When a decision
  needs to change, propose a new record that supersedes the old one instead of
  quietly working around it.
- `/theme`, `/schema`, `/section`, `/review`, `/retro`, `/promote` live in
  `.claude/skills/`. Per-client source material is in `docs/`.
- **`/review`** (typed by Jordan, never run on your own) hands the change, the
  quoted request and the raw build/lint/report/diff output to the read-only
  `reviewer` subagent (`.claude/agents/reviewer.md`) and shows its findings.
  It fixes nothing; Jordan picks what to fix.
- **`/retro`** (typed by Jordan at the end of a session, never run on your own)
  turns Jordan's corrections into lasting rules. Design taste stays with this
  client; only a house rule (said twice, or "always") becomes a starter
  candidate, applied here and listed for `/promote`. It writes only what Jordan
  approves, and never edits the starter.

## Working habits

How a session goes, for Jordan and for Claude.

- **Plan first** for anything bigger than a small fix: `/plan`, or switch the
  mode indicator to plan mode.
- **One session per task:** `/theme`, `/schema`, or a few sections. Start a fresh
  session when the context indicator shows the window filling up.
- **Rewind** by hovering a message. Rewind doesn't restore files changed by
  scripts or Bash (`npm run theme`, `new-page`, `new-section`), so commit before
  big steps.
- **Effort** is set in the model picker. Default medium; raise it for debugging
  or hard problems.
- **After each section:** `/section`, check it on localhost, `/review`, fix what
  matters. At the end of the session, `/retro`.
- **Remote Control (approving from the phone):** plain **Allow** only, never
  "Always allow" (it saves a standing permission that outlives the session).
  Approving a Jordan-only command from the phone (`npm run seed`,
  `npm run insights-db`, `npm run email-domain`) counts as Jordan running it,
  provided he reads the exact command first and uses plain Allow. Claude still
  never runs one without that prompt.
- **Windows, for Remote Control:** sleep set to "Never" while plugged in, and the
  lid action "Do nothing" if the lid gets closed, so the session stays reachable.

## Where things live

```
app/(site)/...            public pages + site layout. app/layout.js is the minimal root.
app/latz-studio/          embedded Studio. Never wrap it in site chrome.
sanity/schemaTypes/       schemas (index.js is the barrel). sanity/structure.js = sidebar.
sanity/presentation.js    PAGES list for live preview. sanity/branding.js = per-client Studio settings.
sanity/leads.js           no Create/Duplicate for leads (contactForm). Starter code: never edit it away.
pages/api/                submitContactForm, formToken, insights/collect, insights/cleanup (decision 0023).
data/config/theme.js      drives the /design preview; /theme regenerates it.
data/config/designHosts.mjs  where /design and ✦ show (localhost, the preview host).
data/queries/<area>/      one GROQ file per query. data/config/ = contact, insights, navigation, redirects.
utils/cms/                fetchContent (fc), sanityConnection, getSanityImageUrl, fetchSeoSettings.
utils/seo/                buildPageMetadata (BPM).
components/layout/Section.js, components/ui/{ButtonLink,buttonStyles,PhoneButton,SanityImage}.js, components/forms/
components/sections/<Page>/   section components (new-section scaffolds them).
components/ui/            also this client's shared components (cards, section headings...): the
                          list approved in /schema is under "Client project" below; /section builds each once.
                          Starter shared components already there: PhoneButton (call button).
scripts/                  the build scripts above. scripts/lib/ = shared helpers.
docs/build-plan.md        runbook A0: Standard vs Custom items, data ownership. /schema reads it.
docs/decisions/           why things are the way they are (0001+ starter, 0100+ this client).
docs/specs/               07 Client Insights spec, 09 setup runbook (A0-A6, B1-B6), 10 the 1.7.0 fix list.
```

## Tailwind guardrails

- **Six color slots only:** `primary`, `secondary`, `accent`, `tertiary`, `dark`,
  `light`, plus `transparent`, `current`, `white`, `black`. The default palette is
  replaced: no `gray-500`, `blue-600`. Opacity modifiers are fine (`bg-dark/50`).
- **`fontSize` is empty.** `text-sm`, `text-lg`, `text-2xl` do nothing. Sizes come
  from `h1`-`h6` and the `.text-*` classes in `app/globals.css`.
- **Before using any `.text-*` class, grep `app/globals.css` for it.** `/theme`
  builds whatever classes the guide has, and they vary per client (some have
  `.text-paragraph-lg`/`-sm`, some don't). A class that is not defined silently
  applies nothing. `npm run docs` and `/design` show the real set.
- **Spacing is literal rem, not Tailwind's /4 scale.** `p-4` is 4rem. Quarter-rem
  steps from `0` to `12`. Check `tailwind.config.js` for the exact keys.
- **Radius:** after `/theme`, only `rounded-none`, `rounded` (DEFAULT),
  `rounded-full`. If `sm`/`lg`/`2xl` still exist the theme step was skipped: flag it.
- **Shadows:** `shadow-soft`, `shadow-card`, `shadow-lifted`, `shadow-none`.
- **Text color is one variable:** `--heading-color` drives every heading and
  `.text-*` class. Never put a literal color in a type rule (`/theme` enforces this).
- Class names must be written out literally. Never build them at runtime
  (`` `py-${n}` ``).
- Do not touch `--nav-h`, `--hero-pt`, `.section-x-padding`, `:focus-visible`,
  `.scrollbar-hide`, `.no-scroll`. `/theme` doesn't either.
- The `/* @gen:* */` markers in `tailwind.config.js`, `app/globals.css`,
  `app/layout.js` and `data/config/theme.js` mark the regions `npm run theme`
  rewrites. Leave the markers in place; edit outside them.

## Data conventions

- Pages call `fc(Q)` (`fetchContent`) and `BPM({ slug, query })`
  (`buildPageMetadata`); a page with no Sanity document (the legal pages) calls
  `BPM({ slug, title })`. BPM sets the whole `openGraph`/`twitter` block (Next
  replaces those per segment): `og:url`, and the same full title in `<title>`,
  `og:title`, `twitter:title`. Home's title is the home SEO title or SEO
  Settings' Default Title, used whole (no template). Singleton queries filter
  `_type == "x" && _id == "x"`.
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
- **The site's address is `NEXT_PUBLIC_SITE_URL`** (`SITE_URL` from
  `utils/seo/siteUrl.js`): `metadataBase` in both layouts, `og:url`, canonical,
  JSON-LD. SEO Settings has no Site URL field; never read one.
- Query exports are named exactly like the file: `FETCH_HOME_PAGE_QUERY` in
  `FETCH_HOME_PAGE_QUERY.js`. No exceptions.
- **Spread props.** The page destructures each schema group and spreads it:
  `<Hero {...hero} />`. Components destructure named props
  (`({ headline, subheadline })`), never one `data` object.
- **Compound queries** return `{ page, <collectionKey> }`, named for what the
  collection holds (`serviceOfferings`, `documents`), never `items`. Destructure
  page groups from `data?.page || {}`, spread them as usual, and pass the
  collection as its own prop: `<Services {...services} serviceOfferings={serviceOfferings} />`.
  Page title is `data?.page?.title`.
- Cross-check a component's props against the page's real query. Stubs drift from queries.
- Images in queries (`SanityImage` needs `asset` and `hotspot`), the two forms
  from Schema conventions:
  - single image: `image{ alt, asset->{url}, hotspot }` (`alt` inside, the `altField`)
  - image array: `images[]{ _key, alt, image{ asset->{url}, hotspot } }` (`alt` beside)

  Files: `"fileUrl": file.asset->url`. SEO block is projected the same way on
  every page (copy it from an existing query).

## Section, ButtonLink, SanityImage

- **`<Section>`** (`components/layout/Section.js`): wrap every section's content
  in it. Props: `as` (outer tag, default `section`; use `header` for the hero),
  `id` (outer tag, for anchors), `bg` (class on the OUTER tag so the color runs
  edge to edge), `py` (inner div, full literal class string, default
  `py-5 lg:py-8.75`; pass only to override), `className` (inner div: height, grid,
  gap). Default import. It is starter code: client builds do not edit it, changes
  go through `/promote`.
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
- One `h1` per page (the hero). Everything after starts at `h2`.
- Carousels and marquees: marquees need a `prefers-reduced-motion` override and
  hover-to-pause. Use `bg-primary`-style real tokens, not invented color names.

## Schema conventions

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

## Contact form

- `data/config/contact.js` (`contactConfig`) is the single source of truth:
  branding, `formFields`, `messaging`, `features.autoResponseEmail` (paid add-on,
  default `false`).
- Field names are `phone` and `submittedAt` everywhere (config, API route, schema,
  emails). Form lives in `components/forms/`. `emailLogo` is on `seoSettings` and
  overrides the config logo in `pages/api/submitContactForm.js`.
- **Email look:** only the logo (and the name, phone and email the emails show)
  comes from SEO Settings. The colors come from the theme: `npm run theme` writes
  `emailColors` in `data/config/theme.js` and `contactConfig.branding.colors`
  reads it. Never put a brand hex in `emails/` (the neutral grays of the shell
  stay). Every email sends its own
  plain-text part (`emails/plainText.js`, Resend's `text`); when the HTML email
  changes, change the text builder with it.
- If the design's fields differ from the defaults, edit `contactConfig.formFields`
  and `sanity/schemaTypes/contactForm.js` together.
- Any button that changes behavior after a successful submit must stop being
  `type="submit"` (native required-field validation blocks the click otherwise).
- **Leads only from the API, with `leads.` IDs** (decision 0019).
  `pages/api/submitContactForm.js` creates every lead (`contactForm`) with
  `_id: leads.<uuid>`: a path ID, private even in a public dataset, so page reads
  stay tokenless. Never re-enable Create or Duplicate for `contactForm` in Studio
  (`sanity/leads.js`, wired in `sanity.config.js`): Studio can only make public
  root IDs. Never seed, script or migrate a lead with a root ID. Editing,
  publishing and deleting leads in Studio is fine. Studio lists them as
  **Leads** in the **Edit Content** tool (`structure.js`, `sanity.config.js`);
  every doc and the CMS guide use those two labels.
- **Sender** (decision 0027): `contactConfig.email.fromDomain` empty = test mode
  (`onboarding@resend.dev`, notification only, delivered only to the Resend
  account's own login, the plus address `<user>+<slug>@latzwebdesign.com` that
  `new-client` prints from `LATZ_EMAIL_USER`, which is `CLIENT_EMAIL` during
  dev). The plus address is only the Resend login and the build's test inbox;
  there is no catch-all. Live forms always go to the client's inbox
  (`CLIENT_EMAIL` at launch, B3).
  Jordan's `npm run email-domain -- --verify` writes it at final review (runbook
  A6); never set it by hand. Every Resend result is checked and a failure logs one
  `[contact-email]` line, addresses masked.
- **Spam guard** (`utils/spam/formGuard.js`, decision 0024): honeypot, signed
  timer token (`FORM_TOKEN_SECRET`), field cleaning, score. Keep the honeypot
  block in `ContactForm.js` through every restyle; if the name or message field
  is renamed, update `contactConfig.spam` to match. Blocks log one
  `[form-guard]` line (Vercel logs). No Turnstile, reCAPTCHA or other outside
  service unless Jordan asks.
- **The honeypot must never be autofilled** (Chrome once filled
  `company_website` and real leads were dropped). Its name is random per client
  (`f_` + 6 characters, new-client writes it into `contactConfig.spam.honeypotField`;
  the starter holds `f_starter`). Name, id and label never contain company, name,
  email, mail, phone, tel, address, website, url, org, fax or zip, and the name
  never equals a real field; the label stays "Leave
  this field empty"; keep `inert`, off-screen positioning (not `display:none`),
  `aria-hidden`, `tabIndex={-1}` and the `data-1p-ignore`/`data-lpignore`/
  `data-bwignore`/`data-form-type` attributes. Only a saved lead
  (`result.data?._id`) pushes the journey `lead` event.
- **Leads carry their source** (decision 0025): the form sends `attribution`,
  the route cleans it with `cleanAttribution` and saves `firstTouch`,
  `lastTouch`, `journey`, `submittedFrom`, `sessionId` and `status: 'new'`. Keep
  both through every restyle. `status`/`value`/`notes` are the client's to edit.

## Client Insights tracking (Phase 1)

Decision 0025, spec `docs/specs/07-client-insights-spec.md`. First-party, no
cookies, nothing third-party. Everything fails silently: a broken piece never
breaks a page or the form.

- **Capture:** `components/analytics/InsightsCapture.js`, mounted in
  `SiteShell`. Both 404s record `not_found`, not a page view: the root
  `app/not-found.js` (unmatched URLs) passes `notFound`, and
  `app/(site)/not-found.js` (`notFound()` in a page, no second shell) is found
  by the `data-insights-not-found` marker in the shared
  `components/layout/NotFoundContent.js`. Edit the 404 copy there.
  All browser storage goes through `utils/insights/browserStore.js`.
- **Events** (`utils/insights/track.js`, Vercel + journey). **Vercel Pro allows
  2 properties per event**: never add a third without checking the plan.
  `cta_click {label, location}` (every `ButtonLink` and navbar link),
  `phone_click`/`email_click {location}` (any `tel:`/`mailto:`, one delegated
  listener: no per-link code; `PhoneButton` is a plain `<a>` for this reason),
  `form_start {form, page}`, `not_found {path,
  from}`, `lead_submitted {source, campaign}` (server, contact route).
- **Location** of a click: `data-track-location="..."` on the link or any wrapper wins
  (`PhoneButton`'s `location` prop writes it),
  else the nearest `<Section id>`, else footer, then header/nav. `ButtonLink`'s `event`
  prop overrides it. Don't bring back the old `CTA Click - ...` events.
- **Journeys:** batched to `pages/api/insights/collect.js` and into the
  client's Neon Postgres (`DATABASE_URL`, tables from `npm run insights-db`).
  Never into Sanity (document cap). Under DNT/GPC no journey is sent, and the
  form sends neither `journey` nor `sessionId` (first/last touch only).
- **Sessions:** one visit per tab, and a new one in the same tab when a new
  campaign arrives (UTMs, click ID or external referrer different from the last
  touch) or after 30 minutes without a page view (`beginPageView` in
  `browserStore.js`). The same path is never recorded twice in a row.
- **Ignored referrers** never start a session or replace the last touch: the
  site's own hostnames (`NEXT_PUBLIC_SITE_URL` + Vercel URL variables, passed in
  by `next.config.mjs`), this project's `*.vercel.app` URLs, localhost, and
  `data/config/insights.js` `ignoredReferrers` (starts with `calendly.com` and,
  from new-client, the client's own preview host `<slug>.latzwebdesign.com`).
  When a client uses a booking or payment provider that sends visitors back,
  add its domain there.
- **`DATABASE_URL` comes from Neon's Vercel integration.** Never put an empty
  `DATABASE_URL=` line in `.env.example`/`.env.local` or in Vercel (it blocks the
  integration), and never `vercel env pull` into `.env.local` (it overwrites
  it): copy the one value by hand, or pull into `.env.neon`. Full steps:
  `docs/specs/09-client-setup-runbook.md`.
- **Retention:** `vercel.json` runs `/api/insights/cleanup` monthly
  (`CRON_SECRET`, Bearer header), deleting journeys older than 13 months. The
  privacy policy promises this: keep the cron and the policy wording in step.
  Vercel Cron Jobs are legacy but supported; moving to Schedules (beta) is
  planned, not done: leave `vercel.json` as is.
- A booking embed counts as a conversion with
  `trackInsight('booking', { location }, { type: 'lead', label: 'booking' })`
  from its "booked" callback.

## Pre-launch

The order is the runbook's: build (A5), sending domain (A6), transfer (B1), Neon
(B2), domain/site URL/`CLIENT_EMAIL`/CORS (B3), and only then **`npm run check --
--launch` (B4)**. Plain `npm run check` is for during the build.

`npm run check` flags what's easy to forget: `docs/build-plan.md` still the
template or with `<...>` placeholders left (warns), unset env vars (by name, never
value; `SANITY_API_TOKEN` included), `NEXT_PUBLIC_SITE_URL` unset or not https
(and the layout or JSON-LD still reading an old SEO Settings `siteUrl`), no real
business name (`CLIENT_NAME` left in `branding.js` or `contact.js`), placeholder CMS guide / Studio logo, buttons not styled for
this client (`buttonStyles.js` still the starter template), theme not run, the form's spam honeypot missing, not `inert`,
clashing with a real field, named or labeled with an autofill word, or still the
`f_starter` placeholder, the `/design/checklist` page still present, the
accessibility statement still the one-word stub (blocks), pages
still on the title placeholder, page registration out of sync, pages with no
`docs/seed/<slug>.json`, and open `_todo` notes in the seed files (only `_todo`
warns; `_note`s are listed as information; whether Sanity
actually has the copy: `npm run seed -- --dry-run` says "nothing to do" once it does),
and Client Insights: `InsightsCapture` missing from `SiteShell` (blocks), the
contact route not saving attribution, the old `CTA Click -` events back, the
cleanup cron missing from `vercel.json`, `DATABASE_URL`/`CRON_SECRET` unset, and
it connects to the journey store and reports the table names and the session
count (warns on a wrong URL or a skipped `insights-db`; never prints the URL), an
empty `email.fromDomain` (warns), the privacy date still the starter's (warns),
the favicon set not made (`npm run icons`), an `icons` key in a layout or an
`app/opengraph-image.*` file, and the starter's default OG image (warns).
**`-- --launch`** turns every launch item into a blocker and adds: the site URL is
`https://www.<domain>` (not the preview subdomain or vercel.app), `CLIENT_EMAIL`
is not `@latzwebdesign.com`, `email.fromDomain` is verified in Resend, leads
counted with the token ("N leads, 0 public"; none at all blocks: send one test
submission) and none has a root ID, the business name in `branding.js` and
`contact.js` matches SEO Settings → Site Name, SEO Settings has an email that is not
`@latzwebdesign.com`, `fetchSeoSettings` revalidate is 300, no
page `revalidate` or `fetchContent` below 60, and SEO Settings has a Default OG
Image while the default file is the starter's, and the dev pages are hidden on
the live domain (the `/design` and ✦ host gates in code, the site URL's host
not a design host). It
can't see off-machine things (Sanity CORS, Vercel env vars and domains,
Deployment Protection, the rest of SEO Settings, inviting the client, a real contact-form
send, the live data check) and lists those for you to do by hand. Neon, the
transfer and the domain come before it, not after. Remove the
`app/(site)/design/checklist` folder at launch (the page and
`ProjectChecklist.js` together; `/design` links to it only while it exists,
via `next.config.mjs`).

**In the starter itself** `npm run check` always fails a known set (no
`.env.local`, `CLIENT_NAME`, the template buttons...). Those ids are listed in
`scripts/lib/check-expected.json` (spec 16 F21), and check prints "matches the
expected starter result" or names each new or gone item. A starter change that
moves the result updates that file in the same commit.

**Dev pages by host, not `NODE_ENV`** (spec 16 S4): the preview host is a
production build too. `/design` and the floating ✦ badge show on localhost and
`<slug>.latzwebdesign.com` (the client's review), 404 / hidden on the live
domain and `*.vercel.app`: one rule, `isDesignHost` in
`data/config/designHosts.mjs`, used by `app/(site)/design/layout.js` (reads
the host, so `/design` renders per request), `DesignSystemBadge` (decides in
the browser, so `SiteShell` never reads the host and pages stay static) and
`check`. `/handbook` and `/start-here` stay dev-only (`NODE_ENV`).

## Known gotchas

- **`draftMode()` throws outside a request.** Never call `fc`/`fetchContent` in
  `generateStaticParams`. Use `sanityClient.fetch(SLUGS_Q)` from
  `@/utils/cms/sanityConnection` (`sanityClient` is `null` with no project ID, so
  guard: `(await sanityClient?.fetch(SLUGS_Q)) || []`).
- **Dynamic routes must pass params to BPM:** `BPM({ slug: `/parent/${slug}`,
  query: Q, params: { slug } })`, with `const { slug } = await params`. With
  params, BPM treats the document as a collection item: no SEO title falls back
  to the item's own `title` (stegaCleaned, OG title too), never the site
  default. The page calls `notFound()` when the document is missing. Pattern:
  `.claude/skills/schema/patterns.md`.
- **`stegaClean()`** (from `next-sanity`) on any CMS string used in a comparison or
  as a class/key (`if (style === 'dark')`). Draft mode adds invisible characters.
- **Every new page goes into `PAGES` in `sanity/presentation.js`.** `new-page`
  does this; dynamic routes also go in `mainDocuments` with a `$slug` filter.
- Full-bleed two-column heroes: the outer edge needs `padding + max(0, gap)`, not
  `max(padding, gap)`. Pull the `container`/`wide` widths from the client's
  `tailwind.config.js` `maxWidth`.
- Builds and runs with no Sanity project ID (placeholders). Keep it that way:
  guard anything that touches `sanityClient`.
- **Studio wrappers:** `formFieldSuspense()` must stay the first entry in
  `sanity.config.js` `plugins` (it's the outermost field wrapper, catching the
  built-in comments plugin's lazy field), and `/latz-studio` renders
  `StudioGate`, which shows a "site data blocked" message in place of a
  SecurityError crash. Re-check both on a Sanity upgrade.
- **On every next-sanity upgrade**, re-check
  `components/ui/VisualEditingClient.js` (debounced `router.refresh()` on draft
  edits) and the draft-mode API. A bump once broke live preview.
- `next dev` writes `AGENTS.md` (imported above). Leave it alone and commit it
  with your work.

## Upstream docs

- The Figma design (screenshots) is required; the client-facing generators'
  output (overview, wireframe, design brief) and Jordan's content draft are
  optional background, exported to `docs/`. See `docs/README.md`. The style guide
  goes in `docs/style-guide/` for `/theme`.
- The older generator docs (Schema & Query, Build Companion, Style Guide, Contact
  Form System, Privacy & Accessibility) live in the Claude Code project in
  claude.ai under `reference/`, with the starter history under `claude/`. **They
  are outside this repo, so Claude Code can't read them:** don't look for them.
  This file and the skills replace the first four for code work; `/theme`
  replaces the Style Guide generator. In the repo, history is `CHANGELOG.md`.

## Client project

### Build plan

Summary of `docs/build-plan.md` (runbook A0), filled in per client: 3-5 lines,
one per Custom item (what it is, who owns its data, the env var names it adds),
or "No custom items." Until then: _not planned yet (run A0)._
