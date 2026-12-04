# Latz Starter

The base for every Latz Web Design client site: one Next.js app with the Sanity Studio built in at `/latz-studio`.

Each client gets their own copy of this repo, their own Sanity organization and project, and owns all of it. This repo is the template. You don't deploy it.

| | |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React 19 |
| CMS | Sanity 6, embedded at `/latz-studio` via next-sanity 13 |
| Styling | Tailwind CSS 3.4, Framer Motion 12 |
| Email | Resend + React Email |
| Hosting | Vercel |
| Language | JavaScript only (`.js`, never `.ts`) |

Every dependency is pinned to an exact version (`.npmrc` has `save-exact=true`). Upgrades are deliberate: bump, test, note it in `CHANGELOG.md`.

---

## How it works

[`HANDBOOK.html`](HANDBOOK.html) explains the whole system in plain language: the starter vs client projects, who does what (you, Claude, the scripts), every step of the per-client flow, every skill and script, the checks, the safety rails, how the system improves, and troubleshooting. Open the file in a browser, or at `localhost:3000/handbook` while `npm run dev` is running (dev only, never on the live site).

This README is the reference; [`START-HERE.html`](START-HERE.html) (`/start-here`) is the checklist you work down.

---

## Requirements

- **Node.js 22.12 or newer**, locally and on Vercel. Sanity 6 won't install on anything older. `package.json` declares `"engines": { "node": ">=22.12" }`, and `.npmrc` has `engine-strict=true`, so `npm ci` refuses to run on an older Node instead of half-installing.
  - Check yours: `node -v`
  - **Install it system-wide, not only through nvm.** Claude Code runs its hooks (the lint hook) with the Node on the Windows PATH, not the one nvm selects in Git Bash. On a system Node below 18.18 the hook only says "lint hook skipped"; with no usable Node on the PATH it can't run at all and you see nothing. Check in PowerShell or cmd: `node -v`.
  - **Vercel note:** Vercel reads `engines.node` and, for an open range like `>=22.12`, builds on the **newest** Node it offers (Node 26 as of Nov 2026), not the version you have locally. To make Vercel match a local Node 22 exactly, change it to `"22.x"` in that client's `package.json`.
- **git**
- **Windows:** works from Git Bash or PowerShell. If `npm ci` / `npm install` prints lots of "tarball data ... seems to be corrupted" or `TAR_ENTRY_ERROR` warnings, your npm cache is corrupted, not the project: run `npm cache clean --force`, delete `node_modules`, and run `npm ci` again.
- **A Sanity account** (the new-client script logs you in if needed)
- A local clone of this repo, kept up to date (`git pull`). The new-client script copies from it. Here it is at `C:/LatzWebDesign/CODE/Client-Code/latz-v2/latz-starter`.
- **`LATZ_CLIENTS_DIR`** (a Windows environment variable, set once): the folder new clients go under, as `<LATZ_CLIENTS_DIR>/<year>/<client-slug>`. Set it in PowerShell, then restart VS Code and any open terminals so they see it:
  ```powershell
  [Environment]::SetEnvironmentVariable('LATZ_CLIENTS_DIR', 'C:/LatzWebDesign/CODE/Client-Code/latz-v2', 'User')
  ```
  Without it, a new client lands next to the starter.

---

## Start a new client

### 1. Run the script

From your local clone of the starter:

```bash
npm run new-client -- --name "Acme Cleaning Co" --domain acmecleaning.com
```

It prints the target folder, creates it (with `LATZ_CLIENTS_DIR` set: `<LATZ_CLIENTS_DIR>/<current year>/acme-cleaning-co/`, creating the year folder if needed; without it: `../acme-cleaning-co/`, next to the starter) and:

1. Copies the starter's **committed** files (uncommitted changes are not copied, it warns you)
2. Sets the client name in `package.json`, `sanity/branding.js` and `data/config/contact.js`, and records the starter version in `package.json` under `latzStarter`
3. Runs `npm ci`
4. In Sanity: creates a **new organization** named after the client, a **project** with a public `production` dataset, CORS origins for `http://localhost:3000` (plus `https://acmecleaning.com` and `https://www.acmecleaning.com` if you passed `--domain`), and two API tokens (viewer + editor)
5. Writes `.env.local` with the project ID, dataset and both tokens
6. Runs `git init` and makes the first commit on `main`. Nothing is pushed.

| Option | |
|---|---|
| `--name "Client Name"` | Required |
| `--domain example.com` | Live domain. Adds it to CORS and sets `NEXT_PUBLIC_SITE_URL` |
| `--dir path` | Target folder; always wins. Default `<LATZ_CLIENTS_DIR>/<year>/<client-slug>`, or `../<client-slug>` if the variable isn't set |
| `--org <orgId>` | Use an existing Sanity organization instead of creating one |
| `--skip-sanity` | Copy, install and commit only. The site runs on placeholder content |
| `--skip-install` | Skip `npm ci` (also skips Sanity, which needs it) |

### 2. Check it boots

```bash
cd ../acme-cleaning-co
npm run dev
```

- `http://localhost:3000`: the site, with placeholder content
- `http://localhost:3000/latz-studio`: the Studio. Log in with your Sanity account.

### 3. Fill in the rest of `.env.local`

- `RESEND_API_KEY`: the Latz Resend key
- `CLIENT_EMAIL`: the inbox that gets new-inquiry emails

`FORM_TOKEN_SECRET` is already filled in: new-client generates a fresh one per
client for the contact form's spam guard (decision 0017). Copy it to Vercel with
the rest. When you test the form, wait a few seconds after the page loads: a
submit under 2 seconds counts as a bot.

**Client Insights** (decision 0018): leads carry where they came from and the
pages the person viewed, and every visit's path goes to the client's own Neon
Postgres. `CRON_SECRET` is already filled in too (the monthly cleanup that
deletes journeys after 13 months); copy it to Vercel. **No Neon during
development:** you build on your Vercel Hobby account without `DATABASE_URL` (the
site works, journeys just aren't stored, and `npm run check` only warns). At
launch, move the project to the client's Vercel Pro team, then add Neon there
(Storage → Create Database → Neon, Free plan; it creates `DATABASE_URL`;
integrations don't move with a transfer, so not before), copy that one value into
`.env.local` by hand (never pull into `.env.local`) and run `npm run insights-db`.
Full development and launch steps: `docs/specs/09-client-setup-runbook.md`.

### 4. GitHub + Vercel

1. Create the client's GitHub repo, then `git remote add origin <url> && git push -u origin main`
2. Import the repo in Vercel: your Hobby account during development (at launch the project moves to the client's Pro team)
3. Copy **every** value from `.env.local` into Vercel → Settings → Environment Variables (Production, Preview and Development), except `DATABASE_URL`: never add it by hand, not even empty (an empty one blocks the Neon integration at launch). On the Optional Integrations screen skip all three (Neon is added at launch; Sanity and Resend are always skipped). `NEXT_PUBLIC_*` values are baked in at build time, so redeploy after adding them.
4. Deployment Protection → Only Preview Deployments (production must be public at launch), Analytics → Enable Web Analytics.

### 5. Live domain in Sanity CORS

The embedded Studio only works on origins listed in the project's CORS settings, with **Allow credentials** on. If you didn't pass `--domain`, add it once the domain is known:

```bash
npx sanity cors add https://clientdomain.com --credentials
npx sanity cors add https://www.clientdomain.com --credentials
```

(or sanity.io/manage → project → API → CORS origins → Add, check "Allow credentials")

**Vercel preview URLs:** don't add a wildcard like `https://*.vercel.app`. The Sanity CLI warns it's risky: it would let any Vercel site make logged-in requests to the project. If you need the Studio on a specific preview, add that exact URL, and remove it afterwards.

### 6. Invite the client

sanity.io/manage → the client's organization → project → **Members** → Invite. Give them the **Editor** role (or Administrator if they should manage members themselves). They log in at `clientdomain.com/latz-studio` with Google, GitHub or email.

When the project is handed over, transfer billing/ownership of the client's Sanity organization to them in sanity.io/manage.

### 7. Per-client setup

The full checklist is `START-HERE.html`, served in dev at `localhost:3000/start-here`. `/design/checklist` lists only the few items it doesn't cover (remove that page at launch; `/design` stays, noindexed). The short version:

- `/theme`: the style guide → colors, type and buttons (`tailwind.config.js`, `globals.css`, fonts in `app/layout.js` through `npm run theme`, then ButtonLink's variants styled from the guide's buttons). Check `/design`.
- `/schema`, then `npm run seed -- --dry-run` and `npm run seed`: schemas, queries and page files from the Figma design, then the copy into Sanity as published content.
- Each section: `/section <page> <section>` → check it on localhost → `/review` → fix what matters. At the end of the session, `/retro`. `npm run report` shows what is built at any point.
- `sanity/branding.js`: Studio logo (`logoUrl`) and CMS guide URL
- `public/cms-guide.html`: replace the placeholder with the client's editing guide (keep its `noindex` meta tag)
- `data/config/contact.js`: form fields, colors, email copy
- `data/config/redirects.mjs`: old URLs, for rebuilds
- Studio → SEO Settings: fill it in, including Site URL (must match `NEXT_PUBLIC_SITE_URL`) and Email Logo

---

## How it's put together

```
app/
  layout.js                  minimal root: <html>/<body> + font variable
  not-found.js               404, wrapped in SiteShell so it keeps nav/footer
  (site)/                    every public page; the route group adds nothing to URLs
    layout.js                globals.css, site metadata, SiteShell
    page.js  about/  services/  contact/  legal/  design/
  latz-studio/[[...tool]]/   the embedded Studio (no site layout, no Tailwind)
  api/draft-mode/            enable/disable, used by the Presentation tool
  start-here/, handbook/     dev only: serve START-HERE.html and HANDBOOK.html (404 in production)
pages/api/submitContactForm.js
sanity/
  env.js                     project ID, dataset, API version, studio path
  branding.js                PER CLIENT: Studio title, logo, CMS guide URL, colors
  schemaTypes/               document schemas
  structure.js               Studio sidebar + singleton rules
  presentation.js            which route shows which document (live preview)
  components/                Studio footer/help popup, logo, "not connected" screen
sanity.config.js             Studio config (basePath /latz-studio)
sanity.cli.js                lets `npx sanity ...` find the project
components/  data/  utils/  lib/  emails/
proxy.js                     noindex headers (Next 16's name for middleware.js)
HANDBOOK.html, START-HERE.html   how the system works; the per-client checklist
scripts/new-client.mjs, scripts/bump-version.mjs   removed from client copies
```

### Runs without Sanity

With no `NEXT_PUBLIC_SANITY_PROJECT_ID`, the site builds and runs on placeholder content: `fetchContent` and `fetchSeoSettings` return `null`, the nav uses `PLACEHOLDER_NAV_LINKS`, and `/latz-studio` shows a "not connected" screen. The contact form still validates and responds, it just doesn't email or store anything.

### Sanity access

| Where | Token | Used for |
|---|---|---|
| Normal page reads | none | Published content (public dataset) |
| Draft mode | `SANITY_VIEWER_TOKEN` (viewer) | Presentation tool previews |
| Contact form API | `SANITY_API_TOKEN` (editor) | Writing submissions |
| `npm run seed` | `SANITY_API_TOKEN` (editor), read from `.env.local` by the script | Writing `docs/seed/` copy |
| Journey collector, `npm run insights-db` | `DATABASE_URL` (Neon, not Sanity) | Storing visit journeys (Client Insights) |

Both tokens are server-only (no `NEXT_PUBLIC_`). Why, and the other standing
decisions: `docs/decisions/`.

### Presentation tool (live preview)

Studio → **Live Preview** loads the site's own pages in draft mode, side by side with the editor. Text from Sanity gets click-to-edit overlays (stega encoding, draft mode only). Add each new page to `PAGES` in `sanity/presentation.js` so the Studio knows which document a route shows.

Stega adds invisible characters to strings in draft mode. If you compare a CMS string in code (`if (style === 'dark')`), wrap it: `stegaClean(style)` from `next-sanity`. Metadata, footer contact links and emails already use clean values.

### Not indexed

`/latz-studio`, `/design`, `/cms-guide.html` and `/api` get an `X-Robots-Tag: noindex` header (`proxy.js`), are excluded from the sitemap and disallowed in `robots.txt` (`next-sitemap.config.js`). Every `*.vercel.app` and `*.latzwebdesign.com` host is noindexed entirely.

### SVGs

```js
import Logo from './logo.svg';          // React component (SVGR)
import logoUrl from './logo.svg?url';   // static file: use logoUrl.src
```

### Redirects

Add old → new URLs to `data/config/redirects.mjs`. They're wired into `next.config.mjs`.

---

## Claude Code

The starter ships a Claude Code layer. Open the client project in VS Code with Claude Code and use:

| | |
|---|---|
| `CLAUDE.md` | Rules Claude follows in every session (Tailwind guardrails, data conventions, Section/ButtonLink/SanityImage, schema conventions, gotchas). Add the client's notes to its "Client project" section. |
| `docs/decisions/` | Why the build is the way it is: one short record per decision (`0001`–`0099` from the starter, `0100+` for this client). Read before changing anything structural; supersede a record instead of working around it. |
| `docs/` | Put the Figma design here (page screenshots, one per section: the only required input). The overview, wireframe, content draft and design brief are optional background; Figma wins where they disagree. See `docs/README.md`. The style guide goes in `docs/style-guide/`. |
| `/theme` | Reads the style guide in `docs/style-guide/`, writes `tokens.json`, pauses for review, runs `npm run theme` to build the colors and type, then styles `ButtonLink`'s variants from the guide's buttons and pauses again. Step one for every client. |
| `/schema` | Reads the Figma design in `docs/`, shows an analysis (including where optional docs disagree with Figma) and behavior questions, then builds schemas, queries and page files in three phases, and writes the page copy to `docs/seed/`. Approve each phase before it moves on. |
| `npm run seed` | Puts `docs/seed/*.json` into Sanity as published content: fill-empty only, never overwrites Studio edits. Start with `npm run seed -- --dry-run`. You run it, after `/schema` Phase 3. See `docs/README.md`. |
| `/section home landing-hero` | Builds one section from the screenshot against the page's real query. Ends with what to check on localhost. |
| `/review` | After `/schema` or `/section` (or any change, or `/review main..HEAD`): runs build, lint, `npm run report` and `git diff`, quotes your request, and hands it all to the read-only `reviewer` subagent (`.claude/agents/reviewer.md`), which checks the change against what you asked, `CLAUDE.md` and `docs/decisions/`. Shows the findings and a merge-danger line; fixes nothing until you say which. |
| `/retro` | At the end of a session: collects your corrections (quoted), classifies each as design taste (this client only, never the starter), client decision (a `docs/decisions/0100+` record), house rule (said twice or "always": a lint rule, script check, reviewer item, `CLAUDE.md` line or decision record, in that order of preference) or one-off. Proposes a table and writes only what you approve, only in the client. House rules are listed for `/promote`. Asks when it can't tell taste from a house rule. |
| Lint hook | After Claude edits a `.js`/`.mjs`/`.jsx` file, `scripts/hooks/lint-edited.mjs` runs `eslint --fix` on that file and hands any remaining errors back to Claude to fix. Warnings are ignored; it never blocks. Set in `.claude/settings.json`, visible under Customize > Hooks. |
| `/promote` | Takes a fix from this client and applies a generic version to the starter. Add the starter as a second folder with a personal `.claude/settings.local.json` (`permissions.additionalDirectories: ["C:/LatzWebDesign/CODE/Client-Code/latz-v2/latz-starter"]`; the full path, because clients no longer sit next to the starter), Reload Window, then run it. It never commits or pushes: review the starter's `git diff`, then commit and push yourself. Remove the settings file afterwards. |

Daily loop: keep `npm run dev` running in your own terminal and review on localhost. Claude edits files and runs `npm run build` and `npm run lint`. It does not run the dev server, push or deploy. Per section: `/section` → localhost → `/review` → fix → and `/retro` at the end of the session. Working habits (plan mode, one session per task, rewind, effort) are in `CLAUDE.md`.

`.claude/settings.json` allows `npm run build`, `lint`, `theme`, `docs`, `new-page`, `new-section`, `check`, `report`, `bump`, `node scripts/check-icon.mjs`, read-only git (`status`, `diff`, `log`, `show`) and `npm run seed -- --dry-run` / `--init` (never a real seed). It asks before `npm install`, `npm ci`, `npm run remove-page` and `git commit`, and denies `git push`, `vercel`, `npx vercel` and reading `.env.local` and the other real env files. Anything not listed asks. The rules are written for the Bash tool (Claude is told to use it), with PowerShell copies as a fallback, and apply only once the folder is trusted. These are guardrails, not a vault. Check them with `/permissions`.

`/theme`, `/schema`, `/section` and `/retro` refuse to run in the starter itself, and so do the file-writing scripts (`theme`, `new-page`, `new-section`, `remove-page`, `seed`). `/page`, `/site` and `/legal` are not built yet.

---

## Commands

| | |
|---|---|
| `npm run dev` | Dev server on :3000 (site + Studio, plus `/start-here` and `/handbook`) |
| `npm run build` | Production build, then sitemap/robots generation (`postbuild`) |
| `npm start` | Serve a finished production build |
| `npm run lint` | ESLint (`eslint .`, Next 16 dropped `next lint`) |
| `npm run sitemap` | Sitemap + robots.txt (runs automatically after `build`) |
| `npm run theme` | Style guide → design system from `docs/style-guide/tokens.json` (`-- --init` writes a blank one, `-- --dry-run` previews) |
| `npm run docs` | Show what `/schema` and `/section` will read in `docs/` (`-- --json` for the skills) |
| `npm run new-page -- <slug>` | Scaffold + register a page (`--title "..."`, `--icon <Name>`, `--dry-run`) |
| `npm run remove-page -- <slug>` | Remove a page (files, its section components, registration; `--dry-run`) |
| `npm run new-section -- <page> <section>` | Scaffold a section component and wire it in (`--dry-run`) |
| `npm run seed` | Write `docs/seed/*.json` into Sanity as published content (fill-empty only). `-- --dry-run` previews, `-- --dry-run --offline` checks the files, `-- <slug>` seeds one file, `-- --force` overwrites, `-- --init <slug>` writes a skeleton |
| `npm run report` | What is actually built, read from the files: per page and section, schema / query / component (stub or real) / page wiring, copy state, traps. `-- home` for one page, `-- --json` |
| `npm run check` | Pre-launch check |
| `npm run insights-db` | Create the Client Insights journey tables in the client's Neon database (reads `DATABASE_URL` from `.env.local`; safe to rerun). `-- --dry-run` prints the SQL |
| `npm run email:dev` | React Email preview on :3001 |
| `npm run bump -- <type> "<line>"` | Starter only: version bump + CHANGELOG (used by `/promote`; `--section Added`). Warns if `HANDBOOK.html` misses a skill or npm script |
| `node scripts/check-icon.mjs <names>` | Check `@sanity/icons` names exist before importing them |
| `npm run new-client -- --name "..."` | Starter only: create a client project |

Anything mechanical in the build is a script, so the whole per-client flow can be
run by hand without Claude. The skills just call these and do the judgment.

---

## Changing the starter

1. Make the change on a branch (or run `/promote` from the client that found the fix), run `npm run build` and `npm run lint`
2. Update `HANDBOOK.html` if a skill, script, hook, permission or flow step changed
3. `npm run bump -- <patch|minor|major> "<changelog line>" [--section Added]`: bumps `package.json` and the lockfile and adds the `CHANGELOG.md` entry (patch for fixes, minor for new features, major for anything that breaks existing client code). It warns if `HANDBOOK.html` doesn't mention a skill or npm script.
4. Commit, then merge to `main` (new-client copies the current branch, so clients get the change once it's on `main`)

Client projects record the starter version they began from in `package.json` → `latzStarter`. Fixes don't flow to existing clients automatically.
