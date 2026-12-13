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

**Growth rule:** new content goes into a skill or `docs/conventions/`; CLAUDE.md gets at most one pointer line per item.

## The per-client order

The order and step IDs (A0–A6, A5.1–A5.6, B1–B6) are the setup runbook's:
`docs/specs/09-client-setup-runbook.md` (START-HERE is the tick-box version, HANDBOOK the plain-language one).

## The scripts

Every script and its flags: `docs/conventions/scripts.md`. Jordan-only (Claude never runs
the real one): `npm run seed`, `npm run insights-db`, `npm run email-domain`; starter only:
`npm run new-client`, `npm run bump`.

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
- **Figma MCP is read-only:** read tools allowed, write tools denied; assets via `npm run figma-asset`, never curl. Split and setup: `docs/conventions/figma.md`.
- **Seeding is Jordan's step.** Claude may run `npm run seed -- --dry-run ...` (always
  `--dry-run` first, so the one allow rule covers `--dry-run --offline` too) but
  never a real `npm run seed` or `--force`: those write to Sanity and prompt.
  (A phone approval of the exact command with plain Allow counts as Jordan
  running it: see Remote Control below.) `npm run seed` reads `SANITY_API_TOKEN` from `.env.local` itself; Claude still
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
  `remove-page`, `add-blog`, `seed`) refuse to run here.
- **Output formats (decision 0030):** markdown for what Claude reads, HTML for people, JSON as the only source (scripts render the views; edit the JSON, never a generated view); never read an HTML file as input. Schemas, validator, render scripts: `docs/conventions/output-formats.md`.
- **Keep `HANDBOOK.html` current.** When a skill, script, hook, permission or
  flow step changes, update `HANDBOOK.html` in the same change. (`npm run bump`
  warns when it doesn't mention a skill or npm script.)
- **Read `docs/decisions/` before changing anything structural.** When a decision
  needs to change, propose a new record that supersedes the old one instead of
  quietly working around it.
- `/theme`, `/schema`, `/section`, `/review`, `/retro`, `/promote` live in
  `.claude/skills/`. Per-client source material is in `docs/`.
- **One session per task:** `/theme`, `/schema`, or a few sections. Start a fresh
  session when the context indicator shows the window filling up.
- **Session handoff:** skills start from and end by updating `docs/build-notes.md`; never estimate your own context, ask Jordan: `docs/conventions/session-handoff.md`.
- **Remote Control (approving from the phone):** plain **Allow** only, never
  "Always allow" (it saves a standing permission that outlives the session).
  Approving a Jordan-only command from the phone (`npm run seed`,
  `npm run insights-db`, `npm run email-domain`) counts as Jordan running it,
  provided he reads the exact command first and uses plain Allow. Claude still
  never runs one without that prompt.
- `/review` and `/retro` are typed by Jordan, never run on your own.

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
                          Rich text (PortableText.js, schema partial, query fragment): .claude/skills/section/components.md.
scripts/                  the build scripts (docs/conventions/scripts.md). scripts/lib/ = shared helpers.
docs/build-plan.md        runbook A0: Standard vs Custom items, data ownership. /schema reads it.
docs/decisions/           why things are the way they are (0001+ starter, 0100+ this client).
docs/specs/               07 Client Insights spec, 09 setup runbook (A0-A6, B1-B6), 10 the 1.7.0 fix list.
docs/conventions/         on-demand rules: scripts, seo-and-assets, contact-form, client-insights, check, upgrades, output-formats, figma, icons.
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
- **A client's scale may carry added steps** (spacing keys, `aspect-<name>`, `.text-h1`…`.text-h6`) from `/theme`: `.claude/skills/theme/SKILL.md`.
- **Radius:** after `/theme`, only `rounded-none`, `rounded` (DEFAULT),
  `rounded-full`. If `sm`/`lg`/`2xl` still exist the theme step was skipped: flag it.
- **Shadows:** `shadow-soft`, `shadow-card`, `shadow-lifted`, `shadow-none`.
- **Text color is two variables:** `--body-color` drives body text and `.text-paragraph*` / `.text-caption*`,
  `--heading-color` headings and the other `.text-*` classes. Never put a literal color in a type rule (`/theme` enforces this).
- **Light or dark site:** `siteTheme` from `/theme`; shared surfaces read `siteTone` (`data/config/theme.js`), not a literal `bg-white`/`bg-light`: `.claude/skills/theme/SKILL.md`.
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
- OG image, favicons, Studio logo and the launch cache values: `docs/conventions/seo-and-assets.md`.
  `revalidate` goes only in page and layout files: Next ignores it in a component, so never export one there.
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

Props, variants, presets: `.claude/skills/section/components.md`. Read it before building or changing a component.

- Wrap every section's content in `<Section>`. One `h1` per page (the hero).
- Buttons are `<ButtonLink>` with an explicit `variant`; call buttons are `<PhoneButton>`, never a `ButtonLink` to `tel:`.
  `Section.js` and `ButtonLink.js` are starter code, never styled per client.
- Every CMS image is `<SanityImage>`. Never override `objectPosition`.
- Icons, brand graphics and single-colour masks: `docs/conventions/icons.md`.

## Schema conventions

Schema rules (groups, SEO, images, paragraph arrays, seed files, icons, CTAs, opening hours) and the
Figma-first input rule: `.claude/skills/schema/conventions.md`; code patterns in `patterns.md` next to it.
Read both before touching `sanity/schemaTypes/`.

## Contact form

Full rules: `docs/conventions/contact-form.md`. Never break these:

- Never re-enable Create or Duplicate for `contactForm` in Studio (`sanity/leads.js`, wired in `sanity.config.js`):
  Studio can only make public root IDs. Never seed, script or migrate a lead with a root ID.
- Keep the honeypot block in `ContactForm.js` through every restyle. The honeypot must never be autofilled.
- `email.fromDomain`: Jordan's `npm run email-domain -- --verify` writes it at final review (runbook A6); never set it by hand.

## Client Insights tracking (Phase 1)

Full rules: `docs/conventions/client-insights.md`. Never break these:

- Journeys go to the client's Neon Postgres, never into Sanity (document cap).
- **Vercel Pro allows 2 properties per event**: never add a third without checking the plan.
- Never put an empty `DATABASE_URL=` line in `.env.example`/`.env.local` or in Vercel (it blocks the integration),
  and never `vercel env pull` into `.env.local` (it overwrites it).

## Pre-launch

What `npm run check` and `check -- --launch` cover, the starter's expected result and the dev-pages-by-host
rule: `docs/conventions/check.md`. Launch order: runbook B1–B4.

## Known gotchas

- **`draftMode()` throws outside a request.** Never call `fc`/`fetchContent` in
  `generateStaticParams`. Use `sanityClient.fetch(SLUGS_Q)` from
  `@/utils/cms/sanityConnection` (`sanityClient` is `null` with no project ID, so
  guard: `(await sanityClient?.fetch(SLUGS_Q)) || []`).
- **`stegaClean()`** (from `next-sanity`) on any CMS string used in a comparison or
  as a class/key (`if (style === 'dark')`). Draft mode adds invisible characters.
- **Every new page goes into `PAGES` in `sanity/presentation.js`.** `new-page`
  does this; its dynamic routes (`"blog/[slug]" --type …`) go in `mainDocuments` with a `$slug` filter.
- Builds and runs with no Sanity project ID (placeholders). Keep it that way:
  guard anything that touches `sanityClient`.
- Full-bleed hero padding: `.claude/skills/section/components.md`. Studio wrappers and next-sanity upgrade
  checks: `docs/conventions/upgrades.md`.
- `next dev` writes `AGENTS.md` (imported above). Leave it alone and commit it
  with your work.

## Upstream docs

The older generator docs (Schema & Query, Build Companion, Style Guide, Contact Form System, Privacy &
Accessibility) live in claude.ai, outside this repo: don't look for them. What goes in `docs/`: `docs/README.md`.

## Client project

### Build plan

Summary of `docs/build-plan.md` (runbook A0), filled in per client: 3-5 lines,
one per Custom item (what it is, who owns its data, the env var names it adds),
or "No custom items." Until then: _not planned yet (run A0)._
