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

- **Node.js 26 (LTS)**, locally and on Vercel. `package.json` pins `"engines": { "node": "26.x" }`, and `.npmrc` has `engine-strict=true`, so `npm ci` refuses to run on any other major instead of half-installing (decision 0029). Install trouble (nvm in Git Bash, an old global npm, `npm.ps1`): runbook Gotchas.
  - Check yours: `node -v`
  - **Install it system-wide, not only through nvm.** Claude Code runs its hooks (the lint hook) with the Node on the Windows PATH, not the one nvm selects in Git Bash. On a system Node below 18.18 the hook only says "lint hook skipped"; with no usable Node on the PATH it can't run at all and you see nothing. Check in PowerShell or cmd: `node -v`.
  - **Vercel note:** Vercel reads `engines.node`, so with `26.x` it builds on Node 26, the same major as your machine. Nothing to set in the Vercel project (runbook A4).
- **git**
- **Windows:** works from Git Bash or PowerShell. If `npm ci` / `npm install` prints lots of "tarball data ... seems to be corrupted" or `TAR_ENTRY_ERROR` warnings, your npm cache is corrupted, not the project: run `npm cache clean --force`, delete `node_modules`, and run `npm ci` again.
- **A Sanity account** (the new-client script logs you in if needed)
- A local clone of this repo, kept up to date (`git pull`). The new-client script copies from it. Here it is at `C:/LatzWebDesign/CODE/Client-Code/latz-v2/latz-starter`.
- **`LATZ_CLIENTS_DIR`** (a Windows environment variable, set once): the folder new clients go under, as `<LATZ_CLIENTS_DIR>/<year>/<client-slug>`. Set it in PowerShell, then restart VS Code and any open terminals so they see it:
  ```powershell
  [Environment]::SetEnvironmentVariable('LATZ_CLIENTS_DIR', 'C:/LatzWebDesign/CODE/Client-Code/latz-v2', 'User')
  ```
  Without it, a new client lands next to the starter.
- **`LATZ_EMAIL_USER`** (a Windows environment variable, set once): your mailbox name on latzwebdesign.com, the part before the `@`. `new-client` uses it to print each client's Resend login, the plus address `<you>+<slug>@latzwebdesign.com` (decision 0027). Set it in PowerShell the same way, then restart VS Code and any open terminals:
  ```powershell
  [Environment]::SetEnvironmentVariable('LATZ_EMAIL_USER', '<you>', 'User')
  ```
  Without it, `new-client` warns and prints `<you>+<slug>@latzwebdesign.com` for you to fill in.

---

## Start a new client

The full steps, with every gotcha, are in the runbook,
`docs/specs/09-client-setup-runbook.md`. It is the source of truth for setup.
The tick-box version is `START-HERE.html` (served in dev at
`localhost:3000/start-here`). Every doc uses the runbook's step IDs:

| Step | What |
|---|---|
| **Part A** | **Development:** your Vercel Hobby account, the preview subdomain `<slug>.latzwebdesign.com`, no Neon |
| A0 | Plan the build before A1 and the proposal: Standard vs Custom items, saved as `docs/build-plan.md` (runbook A0) |
| A1 | `npm run new-client` (below) |
| A2 | `.env.local` and the client's own Resend account |
| A3 | GitHub repo, `main` pushed |
| A4 | Vercel dev project (Hobby) on `<slug>.latzwebdesign.com` |
| A5 | Build the site: A5.1 `docs/`, A5.2 `/theme` + `/design`, A5.3 `/schema`, A5.4 seed, A5.5 sections, A5.6 per-client settings |
| A6 | Sending domain at final review: `npm run email-domain` |
| **Part B** | **Launch:** the client's Vercel Pro team, `www.<domain>`, Neon |
| B1 | Remove the preview domain, transfer the project to the client's Pro team |
| B2 | Add Neon, `npm run insights-db` |
| B3 | Domain (www primary), site URL, `CLIENT_EMAIL`, protection, CORS, SEO Settings |
| B4 | `npm run check -- --launch` |
| B5 | Verify leads, email and tracking on the live site |
| B6 | Hand-off: invite the client, the CMS guide's Leads section |

### A1. Run the script

From your local clone of the starter:

```bash
npm run new-client -- --name "Acme Cleaning Co" --domain acmecleaning.com
```

It prints the target folder, creates it (with `LATZ_CLIENTS_DIR` set: `<LATZ_CLIENTS_DIR>/<current year>/acme-cleaning-co/`, creating the year folder if needed; without it: `../acme-cleaning-co/`, next to the starter) and:

1. Copies the starter's **committed** files of the current branch. It warns, at the start and again at the end, when the starter has uncommitted changes (not copied) or is not on `main`
2. Sets the client name in `package.json`, `sanity/branding.js` and `data/config/contact.js`, records the starter version in `package.json` under `latzStarter`, and writes a random spam-honeypot field name (`✓ Spam honeypot field: f_…`)
3. Runs `npm ci`
4. In Sanity: creates a **new organization** named after the client, a **project** with a public `production` dataset, deletes the `http://localhost:3333` CORS origin Sanity adds to every new project (the standalone Studio's port; this Studio is embedded at `localhost:3000/latz-studio`), CORS origins with credentials for `http://localhost:3000`, the dev preview `https://acme-cleaning-co.latzwebdesign.com`, and (with `--domain`) `https://acmecleaning.com` and `https://www.acmecleaning.com` (decision 0021), and two API tokens (viewer + editor)
5. Writes `.env.local`: project ID, dataset, both tokens, a fresh `FORM_TOKEN_SECRET` and `CRON_SECRET`, and `NEXT_PUBLIC_SITE_URL=https://www.acmecleaning.com` (www is canonical)
6. Runs `git init` and makes the first commit on `main`. Nothing is pushed.

Its next steps end with: fill in `docs/build-plan.md` from the A0 plan.

| Option | |
|---|---|
| `--name "Client Name"` | Required |
| `--domain example.com` | Live domain, without www. Adds apex and www to CORS and sets `NEXT_PUBLIC_SITE_URL=https://www.<domain>` |
| `--dir path` | Target folder; always wins. Default `<LATZ_CLIENTS_DIR>/<year>/<client-slug>`, or `../<client-slug>` if the variable isn't set |
| `--org <orgId>` | Use an existing Sanity organization instead of creating one |
| `--skip-sanity` | Copy, install and commit only. The site runs on placeholder content |
| `--skip-install` | Skip `npm ci` (also skips Sanity, which needs it) |

Then `npm run dev` in the new folder: `http://localhost:3000` shows the site with
placeholder content, `http://localhost:3000/latz-studio` the Studio (log in with
your Sanity account).

### A2. `.env.local` and Resend

Each client has its **own Resend account** (decision 0027): sign one up (free) as
the plus address `<you>+<slug>@latzwebdesign.com` that `new-client` printed
(from the `LATZ_EMAIL_USER` setting; the confirmation lands in your own inbox,
the client does nothing, and there is no catch-all) and create a
**full-access** key.

- `RESEND_API_KEY`: that key
- `CLIENT_EMAIL`: the same plus address during development (only the Resend login and the inbox for your test submissions); the client's real inbox at launch (B3). Live forms always go to the client's inbox.

Until the sending domain is verified (A6), `contactConfig.email.fromDomain` is
empty and the form is in test mode: it sends from `onboarding@resend.dev`, which
Resend only delivers to the account's own address. Notification only, no
auto-response.

The full `.env.local` (names as in `.env.example`): `NEXT_PUBLIC_SANITY_PROJECT_ID`,
`NEXT_PUBLIC_SANITY_DATASET`, `SANITY_VIEWER_TOKEN`, `SANITY_API_TOKEN`,
`RESEND_API_KEY`, `CLIENT_EMAIL`, `FORM_TOKEN_SECRET`, `NEXT_PUBLIC_SITE_URL`,
`NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` (optional), `CRON_SECRET`, and from launch
`DATABASE_URL`. new-client fills in all but `RESEND_API_KEY`, `CLIENT_EMAIL` and
the Google verification.

`FORM_TOKEN_SECRET` is generated per client for the contact form's spam guard
(decision 0024). Copy it to Vercel with the rest. When you test the form, wait a
few seconds after the page loads: a submit under 2 seconds counts as a bot.

**Client Insights** (decision 0025): leads carry where they came from and the
pages the person viewed, and every visit's path goes to the client's own Neon
Postgres. `CRON_SECRET` runs the monthly cleanup that deletes journeys after 13
months; copy it to Vercel. **No Neon during development:** you build without
`DATABASE_URL` (the site works, journeys just aren't stored, and `npm run check`
only warns). Neon is added at launch, after the project moves to the client's Pro
team (B2): never add an empty `DATABASE_URL`, and never pull into `.env.local`.

### A3–A4. GitHub and the Vercel dev project

1. Create the client's GitHub repo, then `git remote add origin <url> && git push -u origin main`
2. Import the repo in **your Hobby account**. Copy **every** value from `.env.local` into Vercel → Settings → Environment Variables (they land in Production and Preview; local dev reads `.env.local`), then set `NEXT_PUBLIC_SITE_URL` to `https://<slug>.latzwebdesign.com` (it's baked in at build time; the www value comes back at launch). Never add `DATABASE_URL` by hand, not even empty.
3. On the Optional Integrations screen skip all three (Neon is added at launch; Sanity and Resend are already set up).
4. Settings → Domains → add `<slug>.latzwebdesign.com` (no DNS step: `*.latzwebdesign.com` has a wildcard record). CORS is already set. Clients never see a vercel.app URL, and the preview is noindexed.
5. Open `https://<slug>.latzwebdesign.com/design`: it must load, with the ✦ badge (the preview is a design host; a 404 means the host gate needs fixing).

The embedded Studio only works on origins in the project's CORS list, with
**Allow credentials** on. new-client sets them all. Never add a wildcard like
`https://*.vercel.app`: it would let any Vercel site make logged-in requests to
the project.

### A5. Build the site

- A5.1: the Figma screenshots and style guide in `docs/`; `npm run docs` shows what was found.
- A5.2: `/theme`: the Figma style guide (through the store; screenshots without a link) → colors, type, spacing and buttons (`tailwind.config.js`, `globals.css`, fonts in `app/layout.js` and Fontshare downloads in `app/fonts/` through `npm run theme`, then the button variants in `components/ui/buttonStyles.js` styled from the guide's buttons). Check `/design`.
- A5.3: `/schema`: schemas, queries and page files from the Figma design, plus the page copy in `docs/seed/`.
- A5.4: `npm run seed -- --dry-run` and `npm run seed`: the copy into Sanity as published content.
- A5.5: each section: `/section <page> <section>` → check it on localhost → `/review` → fix what matters. At the end of the session, `/retro`. `npm run report` shows what is built at any point.
- A5.6: per-client settings:
  - the business name: `new-client` already replaced `CLIENT_NAME`; change it only if the name differs, and keep it the same as SEO Settings → Site Name
  - `sanity/branding.js`: Studio logo (`logoUrl`, from `npm run icons`) and CMS guide URL
  - `public/images/logos/`: the site logo files over the placeholders (`business-name.png`, `business-name-white.png`); a different footer logo goes in `business-name-footer.png`, imported into the `footer` slot of `components/lib/Logo.js`. The alt is "<site name> home" from SEO Settings
  - `public/cms-guide.html`: the client's editing guide, including the **Leads** section (keep its `noindex` meta tag)
  - `data/config/contact.js`: form fields, email copy, `email.timeZone` (leave `email.fromDomain` empty). The emails' colors already come from the theme (`emailColors` in `data/config/theme.js`); only their logo comes from SEO Settings → Email Logo
  - `data/config/insights.js`: booking/payment provider domains in `ignoredReferrers`
  - `data/config/redirects.mjs`: old URLs, for rebuilds
  - the privacy policy's effective date
  - Studio → SEO Settings: fill it in, including Email Logo (the site's address is `NEXT_PUBLIC_SITE_URL`, not a Studio field; Default Title and the home SEO title are full titles, brand included; Default OG Image, at least 1200x630)

`/design/checklist` lists the few items START-HERE doesn't cover (remove the `app/(site)/design/checklist` folder at launch; `/design`'s link to it goes with it). `/design` stays, noindexed: it and the floating ✦ show on localhost and the preview host `<slug>.latzwebdesign.com`, and 404 on the client's live domain (`data/config/designHosts.mjs`). `npm run check` shows what's still open during the build.

### A6. Sending domain

At final review, once you have DNS access: `npm run email-domain` adds
`mail.<domain>` to the client's Resend account and prints the 4 DNS records as
registrar-ready blocks (Type, Name relative to the client's domain, Priority,
Data); enter them exactly as printed, shortest TTL, and keep the client's
existing DMARC (never a second `_dmarc`). Check with Google's DNS, never the
registrar screen: `nslookup -type=TXT <domain> 8.8.8.8` and
`nslookup -type=TXT _dmarc.<domain> 8.8.8.8` return the SPF and DMARC (runbook
A6 has the full DNS rule). `npm run email-domain -- --verify` writes
`email.fromDomain` into `data/config/contact.js` once Resend says verified
(under a minute to an hour). Commit it. Only the `mail.` subdomain is touched.

### Part B. Launch

B1 remove the preview domain from the Vercel project, then transfer it to the
client's Pro team (not yet run for real: the first real client verifies it). B2
add Neon there (Free, Resource Name `<slug>`, Connect a Project with All
Environments and no deployment branches; Default compute 0.25 CU checked in
Neon's console), copy `DATABASE_URL` into `.env.local` by hand,
`npm run insights-db`. B3 Add Domain `www.<domain>` with "Redirect apex to www"
(Vercel's project-specific DNS values; at Squarespace delete "Squarespace
Defaults" first; then the A6 DNS rule again), `NEXT_PUBLIC_SITE_URL=https://www.<domain>`,
`CLIENT_EMAIL` to the client's inbox (never `@latzwebdesign.com`), Deployment
Protection → Standard Protection, remove the preview origin from Sanity CORS,
Web Analytics, SEO Settings with the Default OG Image. **B4** the fail test
(SEO cache at 10, then another non-300 value: both block), SEO cache 300 and
page cache 60, commit and push (that deploy applies B3), then
**`npm run check -- --launch`**, build and lint. B5 the live check (the Neon
queries read the newest converted session; `/design` is a 404 on the live domain).
B6 invite the client: sanity.io/manage → the client's organization → project →
**Members** → Invite as **Editor**; they log in at
`www.<domain>/latz-studio`. When the project is handed over, transfer the Sanity
organization's billing and ownership to them.

---

## How it's put together

```
app/
  layout.js                  minimal root: <html>/<body> + font variable
  not-found.js               404 for unmatched URLs, wrapped in SiteShell so it keeps nav/footer
  (site)/                    every public page; the route group adds nothing to URLs
    layout.js                globals.css, site metadata, SiteShell
    not-found.js             404 for notFound() in a page (no shell: the layout has it)
    page.js  about/  services/  contact/  legal/  design/
  latz-studio/[[...tool]]/   the embedded Studio (no site layout, no Tailwind)
  api/draft-mode/            enable/disable, used by the Presentation tool
  start-here/, handbook/     dev only: serve START-HERE.html and HANDBOOK.html (404 in production)
pages/api/                   the API routes (Pages Router, decision 0023)
  submitContactForm.js       contact form: spam guard, saves the lead (leads.<uuid>), emails
  formToken.js               signed timer token for the spam guard
  insights/collect.js        journey batches into Neon
  insights/cleanup.js        monthly cron: deletes journeys older than 13 months
sanity/
  env.js                     project ID, dataset, API version, studio path
  branding.js                PER CLIENT: Studio title, logo, CMS guide URL, colors
  schemaTypes/               document schemas
  structure.js               Studio sidebar + singleton rules
  presentation.js            which route shows which document (live preview)
  leads.js                   no Create/Duplicate for leads (they come only from the API, decision 0019)
  components/                CustomLayout (footer/help popup), ClientLogo, StudioNotConnected,
                             StudioGate (site data blocked), FormFieldSuspense, JourneyLine (lead Source tab)
sanity.config.js             Studio config (basePath /latz-studio)
sanity.cli.js                lets `npx sanity ...` find the project
components/ui/               ButtonLink (starter code), buttonStyles.js (the button look /theme
                             restyles, decision 0026), PhoneButton (call button, number from SEO Settings)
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
| Contact form API | `SANITY_API_TOKEN` (editor) | Writing submissions (private `leads.<uuid>` IDs) |
| `npm run seed` | `SANITY_API_TOKEN` (editor), read from `.env.local` by the script | Writing `docs/seed/` copy |
| `npm run check -- --launch` | `SANITY_API_TOKEN` (editor), read from `.env.local` by the script | Read-only: looks for leads with a public root ID |
| Journey collector, `npm run insights-db` | `DATABASE_URL` (Neon, not Sanity) | Storing visit journeys (Client Insights) |

Both tokens are server-only (no `NEXT_PUBLIC_`). Leads are created with a path
ID (`leads.<uuid>`), which needs a token to read even in a public dataset, so
page reads stay tokenless and leads stay private. Why, and the other standing
decisions: `docs/decisions/` (0019, 0022).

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
| `CLAUDE.md` | Rules Claude follows in every session (working rules, file layout, Tailwind guardrails, data conventions, gotchas), with one pointer line to each on-demand rule file. Add the client's notes to its "Client project" section. |
| `docs/conventions/` | The rules Claude reads only when a task needs them: scripts, SEO and assets, contact form, Client Insights, `check`, upgrades, output formats, Figma (see `docs/README.md`). Schema and component rules sit with their skills: `.claude/skills/schema/conventions.md`, `.claude/skills/section/components.md`. New rules go here or in a skill, never as more CLAUDE.md text. |
| `docs/decisions/` | Why the build is the way it is: one short record per decision (`0001`–`0099` from the starter, `0100+` for this client). Read before changing anything structural; supersede a record instead of working around it. |
| `docs/` | Put the Figma design here (page screenshots, one per section: the only required input). The overview, wireframe, content draft and design brief are optional background; Figma wins where they disagree. See `docs/README.md`. The style guide goes in `docs/style-guide/`. |
| `/theme` | Reads the style guide in `docs/style-guide/`, writes `tokens.json`, pauses for review, runs `npm run theme` to build the colors and type, then styles the button variants in `components/ui/buttonStyles.js` from the guide's buttons and pauses again. Step one for every client. |
| `/schema` | Reads the Figma design in `docs/`, shows an analysis (including where optional docs disagree with Figma) and behavior questions, then builds schemas, queries and page files in three phases, and writes the page copy to `docs/seed/`. Approve each phase before it moves on. |
| `npm run seed` | Puts `docs/seed/*.json` into Sanity as published content: fill-empty only, never overwrites Studio edits. Start with `npm run seed -- --dry-run`. You run it, after `/schema` Phase 3. See `docs/README.md`. |
| `/section home landing-hero` | Builds one section from the screenshot against the page's real query. Ends with what to check on localhost. |
| `/review` | After `/schema` or `/section` (or any change, or `/review main..HEAD`): runs build, lint, `npm run report` and `git diff`, quotes your request, and hands it all to the read-only `reviewer` subagent (`.claude/agents/reviewer.md`), which checks the change against what you asked, `CLAUDE.md` and `docs/decisions/`. Shows the findings and a merge-danger line; fixes nothing until you say which. |
| `/retro` | At the end of a session: collects your corrections (quoted), classifies each as design taste (this client only, never the starter), client decision (a `docs/decisions/0100+` record), house rule (said twice or "always": a lint rule, script check, reviewer item, a line in a skill or `docs/conventions/` file, or decision record, in that order of preference) or one-off. Proposes a table and writes only what you approve, only in the client. House rules are listed for `/promote`. Asks when it can't tell taste from a house rule. |
| Lint hook | After Claude edits a `.js`/`.mjs`/`.jsx` file, `scripts/hooks/lint-edited.mjs` runs `eslint --fix` on that file and hands any remaining errors back to Claude to fix. Warnings are ignored; it never blocks. Set in `.claude/settings.json`, visible under Customize > Hooks. |
| `/promote` | Takes a fix from this client and applies a generic version to the starter. Add the starter as a second folder with a personal `.claude/settings.local.json` (`permissions.additionalDirectories: ["C:/LatzWebDesign/CODE/Client-Code/latz-v2/latz-starter"]`; the full path, because clients no longer sit next to the starter), Reload Window, then run it. It never commits or pushes: review the starter's `git diff`, then commit and push yourself. Remove the settings file afterwards. |

Daily loop: keep `npm run dev` running in your own terminal and review on localhost. Claude edits files and runs `npm run build` and `npm run lint`. It does not run the dev server, push or deploy. Per section: `/section` → localhost → `/review` → fix → and `/retro` at the end of the session. Working habits (plan mode, one session per task, rewind, effort, Remote Control: plain Allow only, Windows sleep and lid settings) are in the Handbook; `CLAUDE.md` keeps only the two that bind Claude (one session per task, Remote Control).

`.claude/settings.json` allows `npm run build`, `lint`, `theme`, `docs`, `new-page`, `new-section`, `check`, `check -- --launch`, `report`, `bump`, `node scripts/check-icon.mjs`, read-only git (`status`, `diff`, `log`, `show`), `npm run seed -- --dry-run` / `--init` (never a real seed) and `npm run insights-db -- --dry-run` (never the real one). It asks before `npm install`, `npm ci`, `npm run remove-page` and `git commit`, and denies `git push`, `vercel`, `npx vercel` and reading `.env`, `.env.local`, `.env.*.local`, `.env.production`, `.env.development` and `.env.neon`. Anything not listed asks, including `npm run email-domain`, which is yours to run (it writes to Resend and `contact.js`). The rules are written for the Bash tool (Claude is told to use it), with PowerShell copies as a fallback, and apply only once the folder is trusted. These are guardrails, not a vault. Check them with `/permissions`.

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
| `npm run check` | Pre-launch check: blockers exit 1, launch items are warnings during the build. Reads only, never prints values |
| `npm run check -- --launch` | The launch check (runbook B4): every launch item blocks (journey store, www site URL, `CLIENT_EMAIL`, verified sending domain, private leads, privacy date, SEO Settings email, SEO cache 300) |
| `npm run email-domain` | Sending domain (runbook A6): adds `mail.<domain>` to the client's Resend account and prints the DNS records; `-- --verify` writes `email.fromDomain` once verified. Needs a full-access `RESEND_API_KEY`; you only |
| `npm run insights-db` | Create the Client Insights journey tables in the client's Neon database (reads `DATABASE_URL` from `.env.local`; safe to rerun). `-- --dry-run` prints the SQL |
| `npm run email:dev` | React Email preview on :3001 |
| `npm run bump -- <type> "<line>"` | Starter only: version bump + CHANGELOG (used by `/promote`; `--section Added`). Warns if `HANDBOOK.html` misses a skill or npm script |
| `npm run figma-asset -- <url> <path>` | Download one Figma MCP asset URL into `public/` (Figma asset URLs only, never outside `public/`, `--force` to overwrite) |
| `npm run figma-save -- <tool> <node> <source>...` | Save one Figma MCP result into `docs/figma-cache/` exactly as received, with its `meta.json` (`docs/conventions/figma-store.md`) |
| `npm run figma-frames` | Reading view of saved Figma metadata (`frames/<node>.md`), by fixed rules. `-- <node or page>` for some |
| `npm run figma-refresh -- <page or node>` | Remove a changed frame's store entries so the next read is live. `--dry-run` lists only |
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
