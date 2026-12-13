# 09: New client setup runbook (starter 1.7.x)

**Latz Web Design**
**Written:** Dec 3, 2026, from the `insights-test` throwaway run (the first full setup with Client Insights Phase 1). **Updated:** Dec 3, 2026: split into **development (Jordan's Vercel Hobby)** and **launch (client's Vercel Pro team)**. **Updated:** Dec 4, 2026, for starter 1.7.0: a per-client Resend account (A2), the dev preview on `<slug>.latzwebdesign.com` instead of vercel.app (A4), the sending domain at final review (A6), www as the canonical URL, `npm run check -- --launch` at B4 (spec 10, decisions 0019-0021).
**Updated:** Dec 4, 2026, for starter 1.7.1: new A0, plan the build (Standard vs Custom, saved as `docs/build-plan.md`), before A1.
**Updated:** Dec 7, 2026, for starter 1.7.2: the rehearsal's corrections (spec 16 R1-R13): Neon's real screens (B2), Vercel's domain screen and Squarespace DNS (B3), the launch caches and their fail test moved into B4, the converted-session query (B5), the `/design` host checks (A4, B5), session rules.
**Purpose:** every step from "new client" to "live site with leads and tracking working", in order, with the gotchas we hit. This copy lives in the starter at `docs/specs/09-client-setup-runbook.md`; the master copy is in the claude.ai "Claude Code" Project (`claude/09-client-setup-runbook.md`). START-HERE, HANDBOOK, README and CLAUDE.md are written from this file and use its step IDs (A0-A6, A5.1-A5.6, B1-B6). If they disagree, fix the starter, then send this file to the Project chat so it updates the Project copy.

**Status:** ✅ verified on `insights-test` · ⏳ not yet verified end to end (first throwaway client on 1.7.0, then the first real client).

---

## The shape of it

| Stage | Vercel | Site URL | Journey database (Neon) | Custom events in Vercel |
|---|---|---|---|---|
| **Development** | Jordan's account, Hobby | `https://<slug>.latzwebdesign.com` (preview, noindexed) | **None.** Not needed: the collector skips silently without `DATABASE_URL`. | Not on Hobby (dev console only) |
| **Launch** | Project moved to the **client's own Vercel team, Pro** | `https://www.<domain>` (apex redirects to www) | **Added at launch**, in the client's Pro team | Yes |

**Why Neon is added at launch, not during dev:** moving a project between Vercel teams does not carry its integrations along (they must be added again after the transfer), and moving a Marketplace database between teams is a separate step that doesn't always work. Dev traffic is test data anyway, so the client's journey history should start clean on launch day. Lead attribution (source, campaign, journey line, Status) works the whole time: it's saved on the lead in Sanity, not in Neon.

Optional: if you want to see journey data during dev, add a throwaway Neon in your Hobby project and delete it before launch. Not required.

**Clients never see a vercel.app URL.** The dev preview is `<slug>.latzwebdesign.com` on Jordan's domain (decision 0021). `proxy.js` sends `X-Robots-Tag: noindex` on every `*.latzwebdesign.com` and `*.vercel.app` host, so the preview is never indexed.

## What each client ends up with

| Thing | Where | Owner | Plan |
|---|---|---|---|
| Code | `C:/LatzWebDesign/CODE/Client-Code/latz-v2/<year>/<slug>` + private GitHub repo | Client (handed over) | — |
| Sanity project + `production` dataset | Created by `new-client` (client's Sanity org, or `--org <id>`) | Client | Free unless they need more |
| Vercel project | Dev: Jordan's Hobby. Launch: the client's own Vercel team | Client | **Pro** at launch |
| Neon Postgres (journeys) | Added at launch through the Vercel Marketplace in the client's team | Client | Free, 0.25 CU, scale-to-zero (spec 07, "Journey store cost") |
| Resend | Its own Resend account, signed up as the plus address `<you>+<slug>@latzwebdesign.com` (no client step); sends from `mail.<domain>` once verified at A6 (decision 0027) | Client (created by Jordan, who keeps the login unless the client wants their own, B6) | Free |

Test/throwaway clients: Sanity in the "Latz Test Client" org (`--org obe0ky18u`). Phase 2a design sandbox: `insights-test` (Hobby, with Neon).

---

# Part A: Development

## A0. Plan the build (before A1) ⏳

Know what's standard and what's custom before anything is created, so the proposal, the schemas and the launch checks all account for it. Do the planning before A1 (it feeds the proposal); save it into the client folder once A1 has created it.

1. List the site's pages and features. Mark each one **Standard** (the starter covers it: pages and Sanity content, the contact form and leads, Client Insights, SEO, legal pages, and an opt-in blog: `npm run add-blog` adds posts, categories, `/blog` and `/blog/[slug]` once the schema work starts, and a blog is Standard, not Custom) or **Custom** (anything else: extra forms, payments such as Square, e-commerce such as Shopify, booking, third-party embeds or APIs, member areas).
2. For each Custom item, note:
   - What it does, and who owns the data: Sanity, the third party, or both.
   - Accounts the client needs (in the client's name) and any fees the third party charges, monthly or per transaction. These go in the proposal, so "no monthly fees" stays true for what Latz charges.
   - Keys and env vars, dev/sandbox vs live.
   - Lead and tracking impact: does it create a lead through the contact API path (private `leads.*` IDs, attribution, `lead_submitted`)? Is the conversion something other than a lead (a purchase, a booking)? Does the visitor leave the site (add the domain to `ignoredReferrers` at A5.6)?
   - Which runbook steps it changes (A4 env vars, B3, B5 tests) and what to verify by hand before launch, since `check -- --launch` doesn't know about it.
3. Choose the **design tier** with Alyssa (spec 16 S17). **Essentials**, every client (~30-60 min for her): final designs on one page, frames `<Page>-Desktop` / `<Page>-Mobile`, explorations on another page, section frames named, mobile text sizes in the mobile frames, frames marked Ready for dev, buttons from the style guide's button styles. **Full**, larger sites or when the client pays for it: Essentials plus colour, text and spacing variables, auto layout, components with variants, named image and icon layers, the Changed status workflow, focus and error states in the style guide. The build assumes Essentials and uses Full features when present. Write it on the plan's "Design tier" line; the same value goes in `docs/figma.json` at A5.1.
4. Save it as `docs/build-plan.md` in the client folder, plus a short summary in the client section of `CLAUDE.md`. `/schema` reads both. The starter ships the template at that path, so every client folder already has it: fill it in and delete its first line (the `build-plan: template` marker). `npm run docs` shows whether it's filled in and lists any `<...>` slot still unfilled; `npm run check` warns while it isn't, and `check -- --launch` blocks. Write the pages on its "Pages and Sanity content" line, comma-separated, with the keys `docs/figma.json` will use (`home, about, blog/[slug]`): `npm run docs` compares the two lists and the tiers.
5. It's client-specific. Don't change the starter for one client. When the same Custom item shows up on a second client, `/promote` the generic version so it becomes Standard.

## A1. Create the client ✅

Starter folder, on **main**, pushed and clean (`new-client` clones the current branch's committed code, and warns at the start and again at the end when the starter isn't on main or has uncommitted changes):

```
npm run new-client -- --name "Client Name" --domain clientdomain.com
```

- Slug comes from the name. Folder: `latz-v2/<year>/<slug>` (from `LATZ_CLIENTS_DIR`); `--dir <path>` overrides it and always wins.
- `--org <sanityOrgId>` puts the Sanity project in an existing org. Without it, a new org is created.
- `--domain` is the client's live domain **without** www. It sets `NEXT_PUBLIC_SITE_URL=https://www.<domain>` in `.env.local` (www is canonical) and the Sanity CORS origins. Without it, it warns: set both by hand (A4 / B3).
- **Sanity CORS:** Sanity adds `http://localhost:3333` (the standalone Studio's port) to every new project; `new-client` deletes it right away, since this Studio is embedded at `localhost:3000/latz-studio`. Then it adds, all with credentials: `http://localhost:3000`, `https://<domain>`, `https://www.<domain>` and the dev preview `https://<slug>.latzwebdesign.com`. Apex and www are harmless before launch and save a launch step; the preview origin is removed at B3.
- It may open a Sanity login in the browser.

**Check the output:** `✓ latz-starter v<version> (<commit>)` (`<version>` is the starter's `package.json` version, the newest entry in `CHANGELOG.md`), `✓ Spam honeypot field: f_xxxxxx`, `✓ Project created: <id> (dataset: production)`, `✓ CORS: removed http://localhost:3333`, `✓ CORS: ...` for each origin above, both tokens, `✓ FORM_TOKEN_SECRET generated`, `✓ CRON_SECRET generated`, `Committed on main (not pushed)`. No yellow `!` about the starter's branch or uncommitted changes above `Done.`. LF/CRLF warnings are harmless. If it says it couldn't remove `localhost:3333`, delete it in sanity.io/manage → API → CORS origins.

The next steps it prints end with: **fill in `docs/build-plan.md`** from the A0 plan.

**Figma (1.8.0):** the client folder has `.mcp.json` (Figma's MCP server, URL only). Open the folder in VS Code, trust it, start Claude Code: it asks to approve the project's `figma` server: **plain Allow** (never "Always allow"). Then `/mcp` → figma → **Authenticate** if it says so (browser sign-in; stored in your user profile, once per machine). Check: Figma's `whoami` runs without a prompt. Read tools are allowed, write tools denied, a few unrelated ones prompt on purpose (`docs/conventions/figma.md`).

## A2. Local env (`.env.local`) and the client's Resend account ✅

`.env.local` is created by `new-client` in the client's root folder (hidden dot file; open the folder in VS Code). Gitignored. Never paste its values into chat. It already has the Sanity values, `FORM_TOKEN_SECRET`, `CRON_SECRET` and `NEXT_PUBLIC_SITE_URL`.

**Resend, one account per client** (decision 0027):
1. Sign up a new Resend account (free plan) as the **plus address** `<you>+<slug>@latzwebdesign.com`. `new-client` printed the exact address from your `LATZ_EMAIL_USER` setting (unset: it warned and showed the PowerShell line `[Environment]::SetEnvironmentVariable('LATZ_EMAIL_USER', '<you>', 'User')`, the same form as `LATZ_CLIENTS_DIR` in the README; restart VS Code and terminals after setting it). The confirmation lands in your own inbox and the client does nothing. There is no catch-all on latzwebdesign.com.
2. Create an API key with **Full access** (`email-domain` at A6 adds a domain; a sending-only key can't).

Fill in by hand:
- `RESEND_API_KEY`: that full-access key.
- `CLIENT_EMAIL`: **the same plus address** during dev. It's only the Resend login and the inbox for your test submissions during the build. **Live forms always go to the client's inbox:** `CLIENT_EMAIL` switches to it at launch (B3), and `check -- --launch` blocks any `@latzwebdesign.com` address.

**Test mode until A6:** `data/config/contact.js` `email.fromDomain` stays empty. The form then sends from Resend's test sender `onboarding@resend.dev`, which Resend only delivers to the account's own address (that's why `CLIENT_EMAIL` is the login during dev). Notification only: the auto-response is skipped with a `[contact-email] test mode` log line. The lead saves either way.

**Send one test submission** once the form works and keep that lead (`leads.<uuid>` ID; delete it only after launch). `check -- --launch` counts all leads with the token and reports "N leads, 0 public"; with no lead at all it blocks with "no leads yet: send one test submission", because "0 public" would prove nothing (B4).

No `DATABASE_URL` during dev. Don't add an empty one.

`npm run dev` → `localhost:3000` and `localhost:3000/latz-studio`.

## A3. GitHub ✅

Private repo for the client, then in the client folder:
```
git remote add origin <url>
git push -u origin main
```

## A4. Vercel dev project (Hobby) and the preview subdomain

1. Your Hobby account: Add New → Project → import the repo.
2. **Environment variables:** every value from `.env.local` (Sanity values, `FORM_TOKEN_SECRET`, `CRON_SECRET`, `RESEND_API_KEY`, `CLIENT_EMAIL`, `NEXT_PUBLIC_SITE_URL`). They land in **Production and Preview** (that's what the import screen sets; Development isn't needed, local dev reads `.env.local`). `CRON_SECRET` is set here, once: the monthly journey cleanup (B2) reads it. **Never add `DATABASE_URL`**, not even empty: Neon creates it at B2. **Then set `NEXT_PUBLIC_SITE_URL` to `https://<slug>.latzwebdesign.com`** in Vercel, overriding the www value copied from `.env.local` (it's read at build time; the www value comes back at B3).
3. **"Optional Integrations" screen:** **skip all three** (Neon is added at launch; Sanity and Resend are always skipped: `new-client` already set up Sanity, and the client's own Resend key is in the env vars).
4. Deploy.
5. **Preview domain:** Settings → Domains → add `<slug>.latzwebdesign.com`. No DNS step: `*.latzwebdesign.com` has a wildcard record. Redeploy if the first build ran before the site URL was set.
6. **Sanity CORS:** nothing to do, `new-client` added the preview origin at A1. Studio works at `https://<slug>.latzwebdesign.com/latz-studio`.
7. Optionally enable Web Analytics (page views only on Hobby).
8. **Deployment Protection:** your choice during dev. If the client reviews the preview, set Vercel Authentication = **Standard Protection** so production (the preview subdomain) is viewable.
9. **Node:** nothing to set. `package.json` pins `"engines": { "node": "26.x" }` (LTS, decision 0029) and Vercel follows it (Settings → Build and Deployment → Node.js Version shows 26.x). Locally, Node 26 system-wide too: `.npmrc` has `engine-strict=true`, so `npm ci` refuses any other major.
10. **Check `/design` on the preview host** ⏳ (first test on a real host): open `https://<slug>.latzwebdesign.com/design`. It must load (colors, type, buttons) and the floating ✦ badge must show, because the preview is a design host (`data/config/designHosts.mjs`). A 404 here means the host gate is wrong: fix it before the client reviews. B5 checks the opposite on the live domain.

The preview is noindexed (`proxy.js`). `npm run check` during dev shows warnings for `DATABASE_URL` / journey store and for the empty `email.fromDomain`. That's expected until A6 and launch.

## A5. Build the site

START-HERE has the detail for each sub-step.

**Sessions:** one task per session (`/theme`, one `/schema` phase, a few sections). Every build skill starts by reading the **Pick up here** block of `docs/build-notes.md` (plus the build plan, `figma.json`, the schema plan where its step needs them, by targeted reads) and ends by updating the notes, asking you to check the context indicator (under 150k continue, over 150k start a new session) and printing the line to paste into the next session. Rules: `docs/conventions/session-handoff.md`.

- **A5.1** Give Claude the Figma file link (or the style guide link) and set `tier` from the build plan. Claude saves the page list and the canvas that holds the web frames through the Figma store (`npm run figma-save`), then runs `npm run figma-map`: a script that pairs `<Page>-Desktop` / `<Page>-Mobile` frames by fixed rules and prints the proposed pages plus an **unmatched** list (strays, names it couldn't pair). You confirm the page map (map the unmatched ones by hand); then `npm run figma-map -- --write` fills in `docs/figma.json` (`file`, `styleGuide`, `tier`, one entry per page; dynamic routes keyed as written, `blog/[slug]`) and deletes the `_template` line. Then `npm run design-check`: the design readiness check against the tier (frame names and pairs, section frames named, stray frames, build-plan pages; Full adds image/icon layer names and repeats), written to `docs/reviews/<date>-design-readiness.json` and an HTML for Alyssa with each fix and its frame link, manual checks last. Send her the HTML; she fixes in Figma, you refresh and rerun. `/schema` fills in each page's sections later. Screenshots stay the fallback for anything without a link (`docs/style-guide/`, `NN-<slug>-page-<section>.png`), plus the optional overview/wireframe/content draft/brief. `npm run docs` shows what was found: frames and node ids per page, link or screenshot per section, and any page the build plan lists that `figma.json` doesn't (or the reverse). Figma is connected from A1 (read-only); images and SVGs from it come down with `npm run figma-asset -- <url> public/<path>`, never curl. Shape and rules: `docs/conventions/figma.md`.
  - **Figma store:** every Figma read is saved once in `docs/figma-cache/` exactly as received (`npm run figma-save`; reading views with `npm run figma-frames`), and skills read the store before calling Figma. When Alyssa moves a frame from Ready for dev to **Changed**, run `npm run figma-refresh -- <page or node>` before the next `/schema` or `/section` on it. **Full tier:** also run `/theme --check` before that `/section` (the style guide's variables against `tokens.json`: `npm run tokens-check` writes `docs/reviews/<date>-tokens-drift.json`; Jordan approves items by id and `/theme` applies only those). On Essentials it says so in one line and stops. Rules: `docs/conventions/figma-store.md`.
- **A5.2** `/theme`, then check `localhost:3000/design` (buttons, colors, type). `/theme` reads the Figma style guide through the store (screenshots in `docs/style-guide/` only without a link) into `docs/style-guide/tokens.json`, values as Figma gives them; colours from Figma are exact, so you check the slot mapping. A Figma text style that disagrees with the guide's written spec: the spec wins and the conflict goes to Alyssa in `docs/build-notes.md`. `npm run theme` converts units, downloads a Fontshare font once by slug (only the weights used, plus `app/fonts/FFL.txt`; you see the download in a dry run first), adds spacing keys for repeating sizes and named aspect ratios, and makes the `.text-h1`…`.text-h6` size classes. A font from anywhere else: the script lists the WOFF2 files to put in `app/fonts/`.
- **A5.3** `/schema` (schemas, queries, page files, the seed copy in `docs/seed/`). It starts with an **analysis** that writes no code: the section map into `docs/figma.json`, each section's design context saved (`get_design_context` without screenshot, `npm run figma-save`), its copy extracted by `npm run figma-copy` into `docs/figma-cache/<node>/copy.json` (every text string verbatim, with a stable id), and **`docs/schema-plan.json`**, the only source: pages, sections, fields with their copy as ids and a copy status (final / placeholder / missing / conflict), image nodes, shared components, collections, settings, decisions, questions by owner. Claude asks the decisions in **grilling rounds** (a few at a time, each with options and a recommendation); you answer in chat (on the build page once C7 exists), Claude writes your answers into the JSON and reruns `npm run render-schema-plan`, which makes `docs/schema-plan.md` (copy text resolved) for Phases 1-3. Never edit the markdown. `npm run check` fails a copy id that isn't in the store. Then two more sessions, each read from `docs/schema-plan.md` only, with **no Figma calls**: the **Phase 1 session** (schemas, plus the seed files: `npm run seed-copy` writes every final copy field from `copy.json` by the plan's copy ids, byte for byte, and notes each placeholder / missing / conflict field as a `_todo`; Claude adds the rest, including `seoSettings.json` with the business facts and opening hours; `npm run seed-copy -- --check` and `npm run seed -- --dry-run --offline` must pass), and the **Phases 2-3 + seed session** (queries, including `data/queries/siteSettings/` when there is one; then the page files with a placeholder stub per section from `npm run new-section`, props spread, the hero stub rendering the page's one `<h1>`; a shared end-of-page CTA is `siteSettings.endCta` with a `PhoneButton`). After Phase 2, `npm run report` shows traps (page files still on the old query shape): expected, Phase 3 clears them. Then you seed (`npm run seed -- --dry-run`, then `npm run seed`).
- **A5.4** `npm run seed -- --dry-run`, then `npm run seed` (Jordan). Then the design's images: `npm run seed -- --dry-run --images` (Claude may run it), then `npm run seed -- --images` (Jordan): each image node in the plan downloaded once into `docs/seed/images/` (gitignored), uploaded as a `placeholder-` asset and linked to its empty field; a field that already has an image is never replaced. Run it within 7 days of saving the design context (the asset URLs expire), or refresh first. Before launch, search Studio's media for `placeholder-` and replace them.
- **A5.5** `/section <page> <section>` for each section, check on localhost, `/review`, `/retro` at the end of a session. `/section` builds from the section's `schema-plan.json` entry and the Figma store, reading Figma (design context without its screenshot, then `get_screenshot`, both saved) only for what the store lacks; desktop + mobile frames, a stacked mobile layout when there is no mobile frame, and an in-between layout it names when there is no tablet frame; snaps listed; the one section-spacing rule; icons per `docs/conventions/icons.md`. Motion is never built from Figma: Jordan gives it per project.
- **A5.6** Per-client settings:
  - **Business name:** nothing to do in most cases. `new-client` already replaced `CLIENT_NAME` from `--name`: `studioTitle` in `sanity/branding.js` and the contact emails' `branding.name` / `autoResponseClosing` in `data/config/contact.js`. Change them only if the business name differs, and keep them the same as SEO Settings → Site Name, which `check -- --launch` compares.
  - **Brand the email:** the contact emails' colors already come from the theme (`npm run theme` writes `emailColors` in `data/config/theme.js`; never a hex in `emails/`). Only the logo comes from SEO Settings → Email Logo. Send one test submission and check the HTML and the plain-text part.
  - **Titles:** SEO Settings → Default Title and the home page's SEO title are **full titles, brand included**. The Title Template is added to every other page, never to home.
  - **OG image:** the client's share image goes in SEO Settings → Default OG Image (at least 1200x630, served cropped to 1200x630 around the hotspot), a page's own SEO image overrides it. Upload it now if the design has one; B3 item 7 is the launch check and has the full rule.
  - **Favicon set and Studio logo**, from one square brand mark. **The only ask of the designer: "export the square mark (icon only, no wordmark) as a PNG"**, at least 512 px, transparent or on its own background. Save it as `public/images/logos/brand-mark.png`, then `npm run icons` (after `/theme`: it reads the theme colors). The **Studio logo rule**: the square brand mark on a contrasting rounded square, never the wordmark, since Studio shows its logo at 25 × 25. `npm run icons` writes `app/favicon.ico` and `app/icon.png` (the mark as exported), and `app/apple-icon.png` and the Studio logo `public/cms/client-logo.png` as the tile: a transparent mark is centred on the first theme color with 3:1 contrast against it (else white or the dark slot; it prints which), a mark on a solid background is used as is; the Studio logo gets rounded corners, `apple-icon.png` stays square (iOS rounds it). It points `branding.logoUrl` at the PNG; rerun after any change to the mark or the theme colors.
  - **Site logo files** in `public/images/logos/` (a different footer logo goes in `business-name-footer.png`, imported into the `footer` slot of `components/lib/Logo.js`; the alt is "<site name> home" from SEO Settings; `business-name.png` is also the JSON-LD `logo`).
  - The CMS guide (with the **Leads** section), the privacy policy effective date, the SEO Settings draft (ask the client for every business fact `docs/seed/seoSettings.json` left as a `_todo`, such as a public email: never a `@latzwebdesign.com` stand-in), booking/payment domains in `data/config/insights.js` (every Custom item in `docs/build-plan.md` that sends the visitor off the site).

Lead attribution and Status work in dev (check a lead's Source tab in Studio after a test submit; the email arrives at the plus address `<you>+<slug>@latzwebdesign.com` from `onboarding@resend.dev`).

## A6. Sending domain (final review, once you have DNS access) ⏳

The client's emails come from `forms@mail.<domain>`. Only the `mail.` subdomain is touched, so the client's current website and email keep working.

1. Client folder: `npm run email-domain`. It reads `RESEND_API_KEY` and `NEXT_PUBLIC_SITE_URL` from `.env.local` (`--domain <domain>` overrides the domain), adds `mail.<domain>` to the client's Resend account if it isn't there yet, and prints the DNS records as registrar-ready blocks: **Type, Name, Priority (MX only), Data**. Safe to rerun.
2. Add the printed records in the client domain's DNS (registrar / DNS host), **entered exactly as printed**. Resend asks for **4 records**, all under `mail.`:
   - TXT `resend._domainkey.mail` (DKIM)
   - MX `send.mail` (with its priority)
   - TXT `send.mail` (SPF)
   - CNAME `rsend.mail` → `send.forge.rmta.net`

   Names are relative to the client's domain: the registrar adds the domain itself. Use the shortest TTL it offers. **Keep the client's existing DMARC record and never add a second `_dmarc`.** No inbox on the client's domain is needed for this.
3. **DNS rule** (after this and any other DNS change): check against Google's DNS, never the registrar screen:
   - `nslookup -type=TXT <domain> 8.8.8.8` must return the root SPF.
   - `nslookup -type=TXT _dmarc.<domain> 8.8.8.8` must return the DMARC.

   Don't rely on registrar presets (Squarespace "Email Security" and the like): add the root SPF, `_dmarc` and a null `_domainkey` as custom TXT records. A leftover wildcard CNAME (`*`) answers `_dmarc` and `_domainkey` lookups: delete it before launch.
4. `npm run email-domain -- --verify`: **checks public DNS first** (Google's 8.8.8.8, no dependency): every Resend record ✓ / ✗, the root SPF (exactly one `v=spf1`) and `_dmarc` (exactly one `v=DMARC1`). It only reports; any ✗ exits 1 and Resend is not asked yet: fix the ✗ rows at the registrar, wait, rerun. Once all rows are ✓ it asks Resend to check. Once Resend says verified, it writes `email.fromDomain: 'mail.<domain>'` into `data/config/contact.js`; until then it exits 1 and changes nothing. Verification can take under a minute or up to an hour: rerun until verified.
5. Commit `data/config/contact.js` and push.
6. Test a submit on the preview: the notification arrives from `forms@mail.<domain>` (still at `CLIENT_EMAIL` = the plus address until launch). The auto-response is a paid add-on, off by default: it's only sent when `contactConfig.features.autoResponseEmail` is `true` and the lead gave an email.

---

# Part B: Launch

## B1. Move the project to the client's Pro team ⏳

⏳ **Still unverified:** the rehearsal skipped the transfer, so the first real client is its first run. Write down anything that differs from these steps and fix this section afterwards.

1. Client's Vercel team on **Pro** (created by or for the client; you're a member).
2. **Remove the preview domain first:** Settings → Domains → remove `<slug>.latzwebdesign.com`. It's Jordan's domain and must not move to the client's team.
3. Dev project → Settings → General → **Transfer** → pick the client's team. Env vars, deployments and domains come along; **integrations don't** (that's why Neon is added after this step).
4. Check Settings → Environment Variables in the new team: all values present.
5. Alternative if a transfer gives trouble: import the GitHub repo fresh in the client's team and re-enter the env vars from `.env.local`.

## B2. Add Neon (journey database) ✅ (settings verified on `insights-test` and in the 1.7.0 rehearsal)

Client's team → project → Storage → Create Database → **Neon**. Neon's screens now say it is **built on Lakebase Postgres**: wording only, same product, same steps.

**Create the database:**

| Setting | Value |
|---|---|
| Region | **Washington, D.C., USA (East)** (same area as Vercel functions, `iad1`). Neon's console shows the same region as **AWS US East 1 (N. Virginia)**, `aws-us-east-1`: that's the match, not a mistake. |
| Managed Better Auth | **Off** |
| Realtime | **Off** |
| Plan | **Free** |
| Compute | **No setting on this screen.** Check it in Neon's console afterwards (below). |
| Resource Name | **`<slug>`** (the client's slug, so the Neon project is easy to find) |

**Connect a Project** (the next screen):

| Setting | Value |
|---|---|
| Environments | **All Environments** |
| Create database branch for deployment | Production and Preview both **unticked** (one database for every deployment; branches would split the journeys) |
| Custom prefix | **Leave empty** (the code reads `DATABASE_URL`; a prefix renames it) |
| Sensitive | **Off** (so you can copy `DATABASE_URL` below) |

**Compute, in Neon's console** (Vercel → Storage → the database → Open in Neon): check **Default compute = 0.25 CU**, scale-to-zero on (the smallest size; change it there if it isn't). The Free plan gives **100 CU-hours of compute per project a month** (spec 07, "Journey store cost"); 0.25 CU keeps a small site well inside it.

- **About 30 variables** land in Vercel (`PGHOST`, `POSTGRES_*`, `NEON_PROJECT_ID`, ...). Only `DATABASE_URL` is used. At launch, once `DATABASE_URL` is on your machine, **mark the unused credentials Sensitive and leave them**; don't delete them. "Needs Attention" is Vercel suggesting exactly that.
- **"Existing environment variable DATABASE_URL":** an empty one got into Vercel. Settings → Environment Variables → delete it, retry.
- **Forgot an environment:** Settings → Environment Variables → `DATABASE_URL` → Edit → tick the missing ones.

**`DATABASE_URL` onto your machine** (pick one):
- Vercel → Settings → Environment Variables → eye icon on `DATABASE_URL` → copy → paste into `.env.local` as `DATABASE_URL=postgres://...`.
- Or `npx vercel env pull .env.neon`, copy only that line into `.env.local`, delete `.env.neon`.
- **Never** `vercel env pull .env.local` (it overwrites the file and wipes the Sanity tokens and secrets).

**Create the tables** (client folder): `npm run insights-db` → 2 tables, 2 indexes, "0 sessions recorded so far".

**`CRON_SECRET`:** nothing to add. It went into Vercel at A4 and moves with the project; the monthly cleanup (`vercel.json` → `/api/insights/cleanup`) reads it.

## B3. Domain, site URL, email, protection, CORS, SEO Settings ⏳ (verified with a vercel.app URL in 1.6.x)

1. **Domain:** Settings → Domains → Add Domain: type **only `www.<domain>`** and tick **"Redirect apex to www"**. Vercel adds the apex itself as the redirect; **primary = www** (decision 0021).
   - **Use the DNS values Vercel shows for this project.** They're project-specific: never copy them from another client or from memory.
   - **Squarespace:** delete the **"Squarespace Defaults"** record group **before** adding Vercel's records (it holds the apex and www records Vercel's would clash with). Enter values with **no trailing dot**.
   
   Then the **DNS rule** from A6 step 3: `nslookup -type=TXT <domain> 8.8.8.8` and `nslookup -type=TXT _dmarc.<domain> 8.8.8.8` still return the SPF and DMARC (never trust the registrar screen), and no leftover wildcard CNAME is left to answer `_dmarc` / `_domainkey`.
2. `NEXT_PUBLIC_SITE_URL` (all environments) = `https://www.<domain>`, overwriting the preview URL. It is the site's only address: `metadataBase`, every page's `og:url` and canonical, the JSON-LD `url`, the sitemap and the tracking's own-hostname list (SEO Settings has no Site URL field since 1.7.2, so there is no Studio site-URL step). Read at build time: the B4 cache commit's deploy applies it. `.env.local` already has the www value from A1.
3. **`CLIENT_EMAIL`** = the client's real inbox, in Vercel and in `.env.local`. Live forms always go there; the plus address was only the Resend login and the build's test inbox. Not the plus address and not **any** other `@latzwebdesign.com` address either (`check -- --launch` blocks every one).
4. **Deployment Protection** → Vercel Authentication = Standard Protection (production domains public; server-side `lead_submitted` 401s on protected deployments).
5. **Sanity CORS:** apex and www are already there from A1. **Remove the preview origin:** `npx sanity cors delete https://<slug>.latzwebdesign.com` (client folder), or sanity.io/manage → project → API → CORS origins. Check the list is exactly localhost, apex and www: `npx sanity cors list` shows it, and `npm run check -- --launch` (B4) compares it for you and names every extra or missing origin.
6. **Analytics tab → Enable Web Analytics** (on Pro now, custom events show up).
7. **Studio → SEO Settings:** phone, email (the client's public address: it shows in the footer, the privacy policy and the accessibility statement; `check -- --launch` blocks while it's empty or `@latzwebdesign.com`), site name, **Default OG Image** (at least 1200x630; it's served cropped to 1200x630 around the hotspot), publish. The OG image rule: a page's own SEO image, else (blog posts and other collection items) the item's main image, else this Default OG Image, else the starter's `public/images/og/default-og.jpg` (Latz artwork: `check -- --launch` blocks while it would show). `twitter:image` always follows `og:image`. The footer shows phone and email as tracked links. Of the contact emails' look, only the logo comes from here (Email Logo, with the name, phone and email they show); their colors come from the theme (`npm run theme` writes `emailColors` in `data/config/theme.js`).
8. **Booking or payment provider?** Add its domain to `data/config/insights.js` (`ignoredReferrers`; starts with `calendly.com` and the client's preview host), commit.
9. **No separate redeploy.** Production picks up `DATABASE_URL`, the www site URL and the real `CLIENT_EMAIL` when the B4 cache commit is pushed, as long as it's pushed after these env changes. Only if you push nothing at B4: Deployments → latest → ⋯ → Redeploy.

## B4. Check before launch

1. **Fail test first**, before raising the caches, to prove the check reads the files: with `utils/cms/fetchSeoSettings.js` still at `revalidate: 10`, run `npm run check -- --launch`: the SEO cache line must block. Set it to another value that isn't 300 (say `60`) and run it again: it must still block. Only then go on.
2. **Caches for launch** (dev uses `10` so Studio edits show at once):
   - SEO Settings: `revalidate` in `utils/cms/fetchSeoSettings.js` to `300` (5 minutes: phone, email and site name rarely change, and every page reads them).
   - Pages (F29): every `export const revalidate = 10` in `app/(site)/**/page.js` and `layout.js`, and the `10` in `utils/cms/fetchContent.js`, to `60` (the lowest value in a route wins, so all of them). A client's content edit then shows within a minute. `check -- --launch` lists any still below 60. Only page and layout files count: Next ignores `revalidate` exported from a component, so components never carry one.
3. Commit and push the cache change: this deploy is the one that applies B3's env changes.
4. **The full launch check:**

```
npm run check -- --launch
```
Every launch item blocks (exit 1) instead of warning; the SEO cache and page cache lines now pass. It reads only and never prints values. Must pass:
- Insights: `InsightsCapture` mounted, attribution saved, `cta_click`, cleanup cron in `vercel.json`, `DATABASE_URL` and `CRON_SECRET` set, **journey store reachable** (tables + count).
- Form: honeypot autofill-safe, unique, inert and not the `f_starter` placeholder.
- `NEXT_PUBLIC_SITE_URL` is `https://www.<domain>` (not the preview subdomain, vercel.app, example.com or localhost), and the site metadata reads it (not an old SEO Settings `siteUrl`).
- `CLIENT_EMAIL` is not any `@latzwebdesign.com` address.
- `email.fromDomain` is set and **verified** in the client's Resend account (A6).
- **Sanity CORS is exactly three origins:** `http://localhost:3000`, `https://<domain>` and `https://www.<domain>` (B14). It reads them with `npx sanity cors list`, which uses your Sanity login (the project's API tokens can't read CORS), so run `npx sanity login` first if it says it can't read them. An extra origin (the preview, `localhost:3333`) or a missing one is named. Credentials on each origin still need a look in sanity.io/manage.
- **Leads are private:** with the editor token it counts all leads and reports "N leads, 0 public" (an unauthenticated `contactForm` query finds none), and finds no lead outside `leads.*` (decision 0019). No lead at all blocks ("no leads yet: send one test submission", A2): "0 public" of nothing proves nothing.
- **Real business name set:** `studioTitle` (`sanity/branding.js`) and `branding.name` (`data/config/contact.js`) are not the `CLIENT_NAME` placeholder and match SEO Settings → Site Name (case and spacing ignored; A5.6).
- Privacy policy effective date is not the starter's.
- SEO Settings email is set and not `@latzwebdesign.com` (B3, item 7). The first `--launch` run on a real client is this check's first live test (it reads Sanity; the starter has no `.env.local`, so it never ran there).
- Dev pages: `/design` and the floating ✦ show only on localhost and the preview host `<slug>.latzwebdesign.com` (`data/config/designHosts.mjs`), a 404 / hidden on the live domain; `/handbook` and `/start-here` are dev-only. The check reads the gates in code and confirms the site URL's host isn't a design host; B5 opens the live `/design` to confirm it's the 404.
- `fetchSeoSettings` revalidate is 300, and no page or `fetchContent` still caches below 60 s (steps 1-2 above).
- Favicon set made from the brand mark (`favicon.ico` not the starter's, `icon.png` and `apple-icon.png` present, no `icons` key in a layout; A5.6), and no `app/opengraph-image.*` file.
- OG image: SEO Settings has a Default OG Image, unless `public/images/og/default-og.jpg` was replaced with the client's own (B3, item 7).
- Build plan: `docs/build-plan.md` filled in (no template marker, no `<...>` slot left; A0).
- The plain `check` blockers: CMS guide, buttons styled for this client (`components/ui/buttonStyles.js` no longer the starter template, `/theme`), accessibility statement written (not the old one-word stub), design checklist page removed, real business name set (no `CLIENT_NAME` placeholder), required env vars.

Then the off-machine list it prints (Vercel env vars, Deployment Protection, a real form send, ...).

## B5. Verify tracking on the live site ✅ (on vercel.app) ⏳ (on a custom domain + Pro)

10 minutes, fresh incognito window per run.

1. **Campaign lead:** `https://www.<domain>/?utm_source=test&utm_medium=email&utm_campaign=launch` → 2-3 pages → contact form → submit (autofill is fine).
   - Studio → Edit Content → Leads: newest lead → Status New, Source tab test/email/launch, journey line.
   - The notification arrives at `CLIENT_EMAIL` (the client's inbox now) from `forms@mail.<domain>`. The auto-response only if `features.autoResponseEmail` is on (paid add-on, off by default).
2. **Leads are private:** in another incognito window, `https://<projectId>.api.sanity.io/v2025-02-19/data/query/production?query=*[_type=="contactForm"]{_id}` → `"result":[]`.
3. **Neon** (Vercel → Storage → database → Open in Neon → Postgres database → **SQL Editor**):
   ```sql
   SELECT id, started_at, source, medium, device, converted, page_count, exit_path
   FROM sessions ORDER BY started_at DESC LIMIT 5;
   ```
   ```sql
   SELECT seq, type, path, label FROM events
   WHERE session_id = (SELECT id FROM sessions WHERE converted ORDER BY started_at DESC LIMIT 1)
   ORDER BY seq;
   ```
   Top session: test / email / converted = true / correct page count. The second query reads the newest **converted** session (the test lead's), so a later visit can't hide it. Expected event types: `page` (one per page), `click` (a navbar CTA shows as `cta: <text> (navbar)`), `form_start`, `lead`.
4. **Vercel → Analytics → Events** (a few minutes; Pro only, skip on Hobby, which shows no custom events): `lead_submitted`, `cta_click`, `form_start`. ⏳ First time on Pro: confirm on the first real client.
5. **Dev pages hidden** ⏳ (first test on a real host): open `https://www.<domain>/design`. It must be the 404, and no ✦ badge shows on any page of the live domain. If `/design` loads, the host gate is wrong: fix it before you hand the site over. (A4 step 10 checked the opposite on the preview.)
6. **Clean up:** delete the test lead in Studio. Optionally clear test sessions: `DELETE FROM events; DELETE FROM sessions;` (only right after launch, before real traffic).

## B6. Hand-off ⏳

- Invite the client: sanity.io/manage → project → Members.
- The CMS guide (`public/cms-guide.html`) uses the labels the Studio shows (the **Edit Content** tool, the **Leads** list) and must include the **Leads** section: Lead Status (New → Contacted → Won/Lost), job value, notes, the Source tab, and UTM links for ads/emails/flyers. Walk the client through it.
- Resend: the account (login: the plus address `<you>+<slug>@latzwebdesign.com`) belongs to the client. Note it in the hand-off. Its login is not where forms go: they go to the client's inbox (`CLIENT_EMAIL`, B3). If the client wants their own login, invite them to the account; otherwise Jordan keeps the login.
- Remove the `app/(site)/design/checklist` folder if `check` hasn't made you already: the page and `ProjectChecklist.js` go together, and `/design`'s link to it disappears on the next build. `/design` itself stays: it 404s on the live domain and keeps working on localhost.
- Font licence: name every self-hosted font in `app/fonts/` in the hand-off with its licence (Fontshare: `app/fonts/FFL.txt`, the ITF Free Font License, free for commercial use; a font the client supplied: their licence).
- Optional: delete `.mcp.json` (the Figma server address). It holds no token and does nothing without a Figma sign-in, so leaving it is harmless.

---

## Gotchas we hit

- **Leads come only from the contact API** (1.7.0). They're created with a private path ID (`leads.<uuid>`), which nobody can read without a token even in a public dataset. Studio can only create root IDs (public), so it has no Create or Duplicate for leads (`sanity/leads.js`): never re-enable them, never seed a lead. Edit, publish and delete still work.
- **Test-mode email** (1.7.0): while `email.fromDomain` is empty, Resend's test sender only delivers to the account's own address. If no email arrives in dev, check `CLIENT_EMAIL` is the account's plus-address login, exactly as `new-client` printed it. Every Resend failure logs one `[contact-email]` line (Vercel logs).
- **The preview is noindexed** by host (`proxy.js`: `*.latzwebdesign.com`, `*.vercel.app`), so leaving it up during dev is safe. It's still removed at B1.
- **Chrome autofill could fill the spam honeypot** and silently drop the lead (fake success). Fixed in 1.6.1: a random per-client field name (`f_` + 6 characters, written by `new-client`), the label "Leave this field empty", `inert` and password-manager opt-outs. Projects made before 1.6.1: set a random name by hand.
- **One tab = one visit, until something new arrives.** A new campaign (different UTMs, click ID or external referrer) or 30 minutes without a page view starts a new session in the same tab. A referrer from the site itself, its `*.vercel.app` URLs, localhost or a domain in `data/config/insights.js` (`ignoredReferrers`: `calendly.com` and the client's preview host) never does. Still use a fresh incognito window per test for clean data.
- **Dev mode is slow on first page loads** (~1s compile): wait before clicking. The same page is never recorded twice in a row (reload, remount, Strict Mode).
- **`npm run check` connects to the journey database:** it reports the table names and the session count, and warns on a wrong `DATABASE_URL` or a skipped `npm run insights-db`. During development (no Neon yet) these are warnings, not blockers; `-- --launch` makes them blockers.
- **Firefox/Brave private windows send Global Privacy Control:** no journey is recorded, and the lead has first/last touch but no journey line (by design). Use Chrome incognito for normal tests.
- **Blocking site storage breaks Studio** (it needs localStorage); the public site and form still work. Studio shows "Studio needs site data allowed for this domain" instead of the Next.js error.
- **Referrer can't be tested on localhost** (https → http drops it); test on the live site.
- **Vercel Hobby can't show custom events** in the dashboard; they appear once the project is on Pro. Skip B5 step 4 on Hobby.
- **Integrations don't move with a project transfer:** add Neon after moving to the client's team (B1 → B2).
- **Vercel Cron Jobs are legacy** (Schedules is in beta). The monthly journey cleanup still runs on Cron Jobs (`vercel.json`); moving to Schedules is planned once it's out of beta.
- **Node 26** (1.8.0, decision 0029): `npm ci` refuses any other major and `new-client` refuses to start. Install Node 26 LTS system-wide and check `node -v` in PowerShell *and* in Git Bash. On Node 26, HTTP/2 responses in Vercel Functions have an empty `statusText`: read `status`.
  - **Git Bash shows an older Node than PowerShell:** nvm is loading in Git Bash. Run `nvm alias default system` and open a new terminal.
  - **`npm -v` shows an old version after a Node install:** an old global npm in `%APPDATA%\npm\node_modules\npm` is taking over. Rename or remove that folder.
  - **PowerShell says `npm.ps1` cannot be loaded** (Windows): run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **`git restore` on an untracked file** fails and cancels the whole command: restore tracked files and `rm` new ones separately.
