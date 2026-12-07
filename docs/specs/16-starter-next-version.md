# 16: Starter next version (1.7.2, 1.8.0, 1.9.0): master spec

**Latz Web Design, Claude Code project**
**Written:** Dec 5, 2026, ~21:45 (post-rehearsal step 2, doc 15). **Updated ~21:50:** reframed for any future client, not Hobs (Hobs was only the rehearsal design). **Updated ~22:25:** S9 reversed (`/legal` skill); Jordan's rehearsal notes J1-J14 merged (section 9); new Pass C (1.9.0, client-facing); `/design` gating corrected (F8). **Updated ~22:40:** §0 locked (S5 clarified). **Updated ~23:10:** §1-§3 locked; B3/B19 rewritten (MCP, cached as received, never condensed); B7 split; orchestrator B21; API store pinned (N16); O10, O17 settled. **Updated ~23:20:** §4 and §5 locked; O15 settled (all three passes ship before the first real client); build page (was N1) → C7, HANDBOOK phases (was N5) → C8. **Updated ~23:25:** §6-§8 locked; every open decision settled as recommended. **Review complete.** **Dec 6 ~00:15:** Pass A session 1 done (P1-P8 + O2, see §11). **Updated Dec 6 ~20:50:** output-format rule (Jordan): S15 + B22 (JSON as the one source for plans, narrow-command exception, JSON shape checks); B6, B9, C3, C7, C9, N15 extended to follow it; X1 gains the session-1 runbook line.
**Status:** FINAL for building (doc 15 step 3 done). Nothing built yet. This file is copied into the starter as `docs/specs/16-starter-next-version.md`. **The Project copy is the master** (same rule as runbook 09, docs 10 and 11): changes are made here first, then copied to the starter. Items are ticked in both copies as they ship.
**Merges:** the rehearsal-test code inventory (`docs/rehearsal-inventory.md` in the starter, untracked), the client's `docs/rehearsal-notes.md` (§2 mismatches 1-63, §3 Figma findings 1-50, logs), `reference/hobs-schema-plan.md`, docs 13 and 14 (now merged here), pins in doc 00, doc 12's candidates, doc 11 (decided 1.8.0 flow), Jordan's notes (J1-J14).
**Where this and doc 11 differ:** doc 11 wins for Figma decisions until step 4 folds this spec into it.

---

## How to read this

**Buckets**
- **Port:** code that exists in rehearsal-test and works live. Copy the generic part into the starter (MIXED files: the pattern, not the rehearsal's content).
- **Fix:** a starter bug or gap the rehearsal found. Built fresh in the starter.
- **Feature:** new capability (1.8.0 Figma flow, 1.9.0 client-facing).
- **Pin:** a parking-lot idea (doc 00).
- **Alyssa:** design-file practices for her list. Nothing to build.
- **Later:** after this round and the first real client.

**Pass** (O15: all three ship before the first real client): **A** = 1.7.2 (Port + Fix). **B** = 1.8.0 (Figma-first build flow). **C** = 1.9.0 (client-facing: accessibility, legal, SEO, preview page, Studio branding, CMS guide, build page, HANDBOOK phases). **–** = no build.

**Docs column** (every item updates every doc that describes it, in the same change; doc 11 rule): RB runbook 09 · HB HANDBOOK · SH START-HERE · RM README · CM CLAUDE.md (incl. Client project template) · PT `.claude/skills/schema/patterns.md` · SD `seed.md` · SK:x a skill's SKILL.md · AG `.claude/agents/reviewer.md` · DEC new decision record (supersede, never edit in place) · DR `docs/README.md` · CL CHANGELOG · S07/S09/S10/S11 the `docs/specs/` copies.

**Source column:** INV = inventory line · N§2 n / N§3 n = rehearsal-notes mismatch / Figma finding · D13 / D14 = docs 13 / 14 · D00 / D11 / D12 = those docs · SP = schema plan · J n = Jordan's notes (section 9).

**★ Client blocker:** a common client setup breaks or ships wrong without it.

---

## 0. Settled (locked by Jordan, Dec 5 ~22:40)

| # | Decision | Source |
|---|---|---|
| S1 | **GitHub-dark look** of HANDBOOK.html and START-HERE.html kept. **Committed by Jordan Dec 5** on `release/1.7.0`. ✅ | Jordan |
| S2 | Starter-first: everything generic goes straight into the starter, not via `/promote`. Every change updates every doc in the same change; each pass ends with a doc-consistency pass. | D11 |
| S3 | `.mcp.json` committed in 1.8.0 (Figma server URL only; sign-in is per machine, stored in the user profile, never in the repo). Ships with the read-allow / write-deny rules in `.claude/settings.json`. `new-client` copies it. Harmless in a handed-over repo (optional delete at B6). Until 1.8.0: stage by name. Options weighed in doc 11: user-level setting (one machine only, rules still per repo), Figma desktop server (app must be open, older), screenshots only (kept as fallback). | D11 d1, N§2 17 |
| S4 | **Dev pages are hidden on the client's live domain, not by `NODE_ENV`** (corrected Dec 5: the preview subdomain is also a production build, and `/design` is the client-facing live preview, J8). `/design` + ✦ show on localhost and the preview host (`*.latzwebdesign.com`), 404 / hidden on the live domain; `/handbook`, `/start-here`, `/build` stay dev-only. `check --launch` verifies. | D14, J8 |
| S5 | **Live forms always go to the client's inbox** (`CLIENT_EMAIL` at launch, B3; `check --launch` blocks any `@latzwebdesign.com` address). The plus address `jordan+<slug>@latzwebdesign.com` is only (1) the login of the client's Resend account, so the client never clicks a signup email, and (2) the inbox for Jordan's test submissions during the build, because Resend's test sender delivers only to the account's own address until the client's domain is verified at A6. There is no catch-all on latzwebdesign.com, and none will be set up. | N§2 15, Jordan |
| S6 | Phase 3 creates placeholder stubs as the standard; `new-section` supports shared components and dynamic routes (1.8.0). | N§2 35, 36 |
| S7 | `notFound()` goes into the dynamic-route pattern, with the `(site)` 404 fix (1.7.x). | N§2 38 |
| S8 | `buttonStyles.js` split goes into the starter with a decision superseding the ButtonLink parts of 0011/0016 (1.7.x). | N§3 50 |
| S9 | **Changed (Jordan, Dec 5): a `/legal` skill** builds the privacy policy and accessibility statement from what the client's site actually does (C2). Pass A still makes the starter's defaults correct for a plain starter site (F4-F6). | Jordan, N§2 46 |
| S10 | No terms page in the starter; footer Terms link dropped by default (`/legal` can add one when the build plan needs it). | N§2 9 |
| S11 | Opening hours live in SEO Settings → JSON-LD (generic, every LocalBusiness client). | SP d8 |
| S12 | 1.8.0: Figma read cache, one section-spacing rule, no-tablet rule, `/review` Figma comparison, `/review` reads big diffs from a file, `/theme` `.text-h1`…`.text-h6` size classes (an element's outline level and its look can differ, e.g. `<h2 className="text-h3">`: correct outline for SEO and WCAG, Figma's look), `figma-asset` script. | D13, N§3 34, 43, 44, 46, 48, 49 |
| S13 | Session budget: under 150k, up to ~200k to finish a phase; Jordan checks the indicator; skills ask, never estimate. | D11 d11 |
| S14 | Remote Control: plain Allow only, never Always allow. Windows: sleep Never when plugged in; lid "Do nothing" if closing it. | D14 |
| S15 | **Output formats (Jordan, Dec 6): agents read markdown, people read HTML, data is JSON, scripts turn the JSON into HTML.** **Markdown:** anything Claude reads as input, especially every session (CLAUDE.md, SKILL.md, patterns.md, agent files, `docs/build-notes.md`, `docs/decisions/`, CHANGELOG, Project docs). **HTML:** anything Jordan, Alyssa or the client reviews or decides on. **JSON:** the data behind every HTML view, kept next to it. **A script renders repeating reports** (every phase, client or section): zero Claude tokens, never stale. Claude writes HTML by hand only for one-off things a person decides on (an option comparison, a planning review); that cost is paid once and nothing reads the file back. **Claude never reads an HTML file as input** (tags fill the context, S13). This means no HTML file as a document Claude reads (reports, guides, rendered pages pulled into context); checking the rendered site through scripts or narrow commands (curl + counting tags, axe, screenshots) stays allowed. **One source:** where a plan has a markdown view for Claude and an HTML view for people, the JSON is the only source and scripts generate both views; Claude edits the JSON, never the generated markdown, so the two can't drift. **Every JSON file has a shape check** (a script validates it; `check` runs it). Built into the starter as B22. | Jordan |

---

## 1. Port (from rehearsal-test) (locked Dec 5 ~22:44)

| # | Item | Files (rehearsal-test) | Source | Pass | Docs | ✓ |
|---|---|---|---|---|---|---|
| P1 | **404 fix:** `app/(site)/not-found.js` (no shell), root `app/not-found.js` = `<SiteShell notFound><NotFoundContent/></SiteShell>`, shared `NotFoundContent.js` with `data-insights-not-found`, `InsightsCapture` treats the marker as a 404 (`not_found`, not a page view) | 4 files, `991a681` | INV, N§2 38 | A | CM, RM, PT, S07 (not_found), CL | [x] |
| P2 | **Dynamic-route pattern:** guarded `generateStaticParams` (`sanityClient?.fetch`), `notFound()` on a missing doc, collection SEO title fallback (own SEO title → item title, stegaCleaned, OG title in step; never the site default). BPM does the fallback in code (O2). | `app/(site)/blog/[slug]/page.js` (pattern only) | INV, N§2 38, 45 | A | PT, SK:schema, CM, CL | [x] |
| P3 | **`buttonStyles.js` split:** `VARIANTS`, `BUTTON_BASE`, `Arrow` in a plain module (server components can't import from `'use client'`); ButtonLink imports them back; `Arrow` drawn as a CSS mask with a starter default arrow SVG; `tertiary-*` variants are a text link + arrow by default (O3), `/theme` restyles or removes it. New decision superseding 0011/0016 ButtonLink parts; `/theme` restyles in `buttonStyles.js`; `check`'s "ButtonLink styled" check follows. | `components/ui/buttonStyles.js`, `ButtonLink.js` | INV, N§3 50 | A | DEC, SK:theme, SK:section, AG, CM, HB, RM, SH, DR, CL | [x] |
| P4 | **`PhoneButton`:** async server component, number from SEO Settings only (`tel:` digits), plain `<a>` so one `phone_click` and no `cta_click`, `location` → `data-track-location`, `variant` / `prefix` / `unstyled`, renders nothing without a phone. Starter shared component. | `components/ui/PhoneButton.js` | INV | A | CM (shared components), S07, HB, SK:section, CL | [x] |
| P5 | **Opening hours:** `seoSettings.openingHours[{ days[], closed, opens, closes }]` (24h HH:MM, validation, preview), query projection, `buildOrganizationSchema` → `openingHoursSpecification` (closed/incomplete rows dropped, key omitted when empty). `/schema` SKILL: "never touch seoSettings.js" gets the hours exception / says where hours go. | `seoSettings.js`, `FETCH_SEO_SETTINGS_QUERY.js`, `lib/seo/buildOrganizationSchema.js` | INV, N§2 28 | A | SK:schema, PT, CM, HB, CL | [x] |
| P6 | **`altField` partial** (alt inside the image, warning when missing) + the image projection everywhere becomes `image{ alt, asset->{url}, hotspot }` | `sanity/schemaTypes/partials/altField.js` | INV, N§2 31 | A | CM (image query rule), SK:schema, PT, SD, CL | [x] |
| P7 | **`Logo` footer variant** (slot pointing at a default file) + `Footer.js` passes `variant='footer'`; **alt default = "`<siteName>` home"** in `Logo.js` itself (rehearsal only fixed the footer; both navbars still say "logo") | `components/lib/Logo.js`, `Footer.js` | INV, N§2 42, 43 | A | CM, HB, RM, SH, RB A5.6, CL | [x] |
| P8 | **seoSettings seed file** as a standard Phase 1 output (business facts: name, phone, address, hours) | `docs/seed/seoSettings.json` (shape only) | N§2 29 | A | SD, SK:schema | [x] |
| P9 | **Dark-site pieces:** `DARK_NAV_EVERYWHERE` (covers dynamic routes), MobileNavbar `PANEL_ICON` (menu icon colour was hard-coded dark), `/design` previews readable on dark | `navigation.js`, both navbars, 3 `/design` components | INV §5 1-3 | B (with B5) | see B5 | [ ] |
| P10 | **Portable Text projection** (`body[]{ ..., _type == "bodyImage" => { alt, caption, hotspot, asset->{ url, metadata{ dimensions } } } }`) | `FETCH_POST_QUERY.js` | INV, N§2 32 | B (with B18) | PT | [ ] |
| P11 | **Shared end CTA from `siteSettings.endCta`** (spread on every page): a documented pattern in `patterns.md` with `PhoneButton`; the `EndCta` markup stays per client (O4). | `EndCta.js`, `siteSettings.js` (pattern only) | INV | B (with B6) | PT | [ ] |
| P12 | **Icon cards / decorative mask:** `credentialsField` (icon from a fixed string list), `CredentialCards`, `BrandMark` (tone map + named aspect ratio): folded into the icons convention (O5, N6); the single-colour mask rule goes into B8. | 4 files (pattern only) | INV | B (with B8) | PT, SK:section | [ ] |
| P13 | **Spacing keys + named aspect ratios** for repeating sizes | `tailwind.config.js` (convention only) | INV, N§3 22 | B (with B4) | see B4 | [ ] |
| P14 | **Blog module:** opt-in `npm run add-blog` (O1), built from the rehearsal pattern (post + category schemas, list page with compound query, `[slug]` route, `presentation.js` mainDocument, seed stubs) using `new-page` / `new-section` (B7). Off by default; a blog becomes Standard in the build plan. | blog files | INV §7 1 | B (after B7, B18) | PT, HB, RB A0, build-plan template | [ ] |

Not ported (rehearsal content, 87 files): page schemas, collections, page files, section components, seed files, figma.json, tokens, fonts, brand assets, CMS guide stand-in, privacy date, `fetchSeoSettings` 300 (a launch step; the starter stays 10), image presets.

---

## 2. Fix (1.7.2, Pass A) (locked Dec 5 ~22:47)

### 2a. Metadata and SEO

| # | Item | Source | Docs | ✓ |
|---|---|---|---|---|
| F1 | ★ **Site metadata from `NEXT_PUBLIC_SITE_URL`:** `metadataBase` from the env var; the layout always returns template, default title and description (today it returns `{}` while SEO Settings `siteUrl` is empty, and the build warns `using localhost:3000`). `siteUrl` dropped or optional; `check --launch` covers it. | D14, N§2 23, 44, 58 | RB B3, HB, CM, SD, CL | [x] (siteUrl dropped) |
| F2 | **Home metadata:** falls back to `defaultTitle` with no SEO title; docs say the home SEO title must be a full title (the template doesn't apply to the home segment). | N§2 44, D14 | HB, seoField description, RB A5.6 | [x] |
| F3 | **Metadata gaps:** `og:url` on every page; `twitter:title` = page title; JSON-LD `logo` = the brand logo (not `null`); collection items fall back to their own title in BPM (O2). | N B5, D14, N§2 45 | RB B3, PT, CL | [x] (O2 part `f2f03a6`) |
| F28 | ★ **OG image and favicon: one source each, verified.** Find out in the code which wins today (`app/opengraph-image.jpg` file vs SEO Settings `ogImage`; Next's file-based metadata normally overrides the metadata object, yet the live rehearsal page had no `og:image` at all). Decide one rule (recommended: SEO Settings OG image per site, per-page override in `seoField`, file only as a build-time fallback), remove the other path, document it. Favicon set (`app/icon`, `apple-icon`, `favicon.ico`) from the brand mark. `check --launch` blocks on the starter's default favicon or OG image. | J13, N B5 | RB A5.6, B3, B4, HB, CM, CL | [x] (Dec 6: page SEO → [item main image] → SEO Settings → `public/images/og/default-og.jpg`, 1200x630; `npm run icons`) |
| F29 | **Page cache at launch (O7):** pages `revalidate` every 10 s in dev; raised at launch like the SEO cache (B4 step), `check --launch` blocks while any page still caches for 10 s. Webhook revalidation stays Later. | D14 | RB B4, HB, CL | [x] (launch value 60) |

### 2b. Legal and dev pages

| # | Item | Source | Docs | ✓ |
|---|---|---|---|---|
| F4 | ★ **Privacy policy default text** correct for a plain starter site: remove payments, postal address / order details, promotional email, "enforce our terms"; name Sanity (content + image CDN), Neon, Resend, Vercel Analytics. `/legal` (C2) tailors it per client. | N§2 46, D14 | CL | [x] |
| F5 | **Legal pages code:** `h1` + correct heading levels; only classes the theme defines (`mb-sm`, `py-sm`, `text-blue-light` apply nothing). | N§2 47 | CL | [x] |
| F6 | ★ **Default accessibility statement** written (page is the word "accessibility"); `check` blocks while the stub is there. `/legal` (C2) tailors it; C1 sets the standard it claims. | N§2 50, D14 | RB B4, HB, CL | [x] |
| F7 | `check --launch` blocks when SEO Settings email is `@latzwebdesign.com`; RB B3 item 8 says so. | N§2 49 | RB B3, B4 | [x] |
| F8 | ★ **Dev pages by host (S4):** `/design` and ✦ visible on localhost and the preview host, 404 / hidden on the client's live domain; `check --launch` verifies. | D14, N B5, J8 | RB B4, HB, CL | [x] |
| F9 | **Checklist removal without dead links (O6):** `ProjectChecklist.js` moves into `app/(site)/design/checklist/` so one folder removal covers both; `/design` shows the link only while the page exists; fix `/schema` SKILL line 165. | N§2 56, INV | SK:schema, RB B6, HB, CM, RM, SH, CL | [x] |

### 2c. Email

| # | Item | Source | Docs | ✓ |
|---|---|---|---|---|
| F10 | **Notification email branded** from the client theme (`tokens.json`) instead of `#3C084D` / `#FFFDF9`; RB line "email branding comes from SEO Settings" corrected (only the logo does). | N§2 59 | RB A5.6, B3, CL | [x] (`emailColors` in `data/config/theme.js`, written by `npm run theme`) |
| F11 | Plain-text email missing spaces ("...comCall Jordan Latz"). | N§2 60 | CL | [x] (`emails/plainText.js`, sent as Resend's `text`) |

### 2d. Studio

| # | Item | Source | Docs | ✓ |
|---|---|---|---|---|
| F12 | Studio list "Form Submissions" → **"Leads"**; docs use the tool title the starter ships ("Edit Content", not "Manage Content"). | N§2 54, D14 | RB B6, HB, SH, CM, cms-guide placeholder, D00 cms-guide entry | [x] (D00 is outside the repo: Project master) |
| F13 | **Studio logo convention:** square brand mark on a contrasting rounded square, never the wordmark (25 × 25). | N§2 41 | RB A5.6, HB, `branding.js` comment | [x] (`npm run icons` writes the Studio logo; session 3: the tile, a transparent mark on a 3:1 theme color, also for `apple-icon.png`) |

### 2e. Scripts

| # | Item | Source | Docs | ✓ |
|---|---|---|---|---|
| F14 | ★ **Plus addressing (S5):** `new-client` prints the exact `jordan+<slug>@latzwebdesign.com` from a setting (e.g. `LATZ_EMAIL_USER`); every doc and message changes (full grep list in N§2 15). Docs state that live forms go to the client's inbox and the plus address is only the Resend login + dev test inbox. CHANGELOG and doc 10 stay as history. | N§2 15 | RB A2, B6, DEC 0020 (supersede), HB, SH, RM, CM, CL | [x] |
| F15 | `new-client` deletes `http://localhost:3333` from Sanity CORS right after creating the project. | D14 | RB A1 | [x] |
| F16 | `new-client`: warn when not on main or not clean; forward slashes in printed paths; next steps end with "fill `docs/build-plan.md`" (A0). | N§2 5, 7, 8 | RB A1 | [x] |
| F17 | `check` warns on an unfilled build plan, `--launch` blocks; `npm run docs` looks for leftover `<...>` placeholders, not just the marker line. | N§2 6, 11 | RB A0, B4, HB | [x] |
| F18 | `check` counts all leads with the token: "N leads, 0 public" or "no leads yet: send one test submission" (no vacuous ✓). | N§2 12 | RB A2, B4 | [x] |
| F19 | `check` counts only `_todo` as open seed items; lists `_note`s without warning. | N§2 57 | HB | [x] |
| F20 | `check`: "`CLIENT_NAME` gone" becomes "real business name set" (compare `studioTitle` / `branding.name` with `seoSettings.siteName`). | N§2 40, D14 | RB A5.6, B4 | [x] |
| F21 | Define the expected `check` result in the starter (the starter's known blockers), so `check` can later be wired into `bump`. | N§2 4 | HB, CM | [x] |
| F22 | ★ **Seed + Portable Text:** never write an empty `{ _type: 'block' }`. Pass A: refuse loudly (file, document, field). Full support comes with B18. | N§2 25, D13 | SD, HB, CL | [x] |
| F23 | Seed docs: one bad file stops the whole run (by design); collection files can't share a page slug (e.g. `service-items.json`); literal `name:` scan limit for schema helpers. | N§2 26, 27, 39 | SD, HB | [x] |
| F24 | `email-domain` prints registrar-ready blocks (Type, Name relative to the client domain, Priority, Data); drop "the part before the client domain". | N§2 61, D14 | RB A6 | [x] |
| F25 | Passing `[form-guard]` line: log `blocked:false`, or doc 10 / RB word it as "reason score-passed". | N§2 16 | S10 | [x] |
| F26 | **Node (O11):** pin `"engines": { "node": "24.x" }` (LTS; Vercel follows `engines`), document it at A4; `.npmrc` engine-strict stays. | N§2 18, D13 | RB A4, gotchas, HB | [x] (decision 0028; new-client refuses any Node but 24) |
| F27 | **Git guardrail hook (O13, Pass A):** a Node `PreToolUse` hook that blocks push, `reset --hard`, `clean -f`, `branch -D`, `checkout .`, `restore .` in Bash and PowerShell, whatever the command shape (incl. `git -C <dir> push`); deny rules stay as a second layer. | D12 #3 | HB, CM, CL | [x] (scripts/hooks/git-guard.mjs, next to the lint hook; 68 piped cases; deny rules extended to the plain forms) |

### 2f. Runbook 09 corrections (docs only, every doc that copies the step)

| # | Step | Correction | Source | ✓ |
|---|---|---|---|---|
| R1 | A1 | CORS list: Sanity adds `localhost:3333` (F15 deletes it). A1 ends with "fill `docs/build-plan.md`". | D14, N§2 5 | [x] |
| R2 | A2 | Plus address for Resend signup and `CLIENT_EMAIL` during dev (F14, S5). | N§2 15 | [x] |
| R3 | A4 | Env vars land as "Production and Preview" (match reality). Protection label "Standard Protection". `CRON_SECRET` set here (B2 points to A4). Node 24.x (F26). | D14, D13 | [x] (also B2 → A4 for CRON_SECRET, B3 label, check by-hand list) |
| R4 | A5.6 | `CLIENT_NAME` already set by `new-client` (change only if the name differs); Studio logo convention (F13); brand the email (F10); full home SEO title (F2); OG image + favicon (F28). | D14 | [x] (business name in 247a167; A5.6 split into sub-steps) |
| R5 | A6 | Resend asks for **4 records** (DKIM TXT `resend._domainkey.mail`, MX + SPF TXT `send.mail`, CNAME `rsend.mail` → `send.forge.rmta.net`); names relative to the domain, entered as printed; shortest TTL; keep the client's existing DMARC, never a second `_dmarc`; no inbox on the client domain needed; verification can take under a minute or up to an hour (keep "rerun until verified"). | D14, N§2 62 | [x] |
| R6 | A6 + B3 | **DNS rule:** after any DNS change, `nslookup -type=TXT <domain>` and `nslookup -type=TXT _dmarc.<domain>` against 8.8.8.8 must return the SPF and DMARC. Never trust the registrar screen. Don't rely on registrar presets (Squarespace "Email Security"): add root SPF, `_dmarc` and null `_domainkey` as custom TXT records. Delete leftover wildcard CNAMEs before launch (they answer `_dmarc` / `_domainkey`). | D14, N§2 63, N B5 | [x] |
| R7 | B2 | Neon: no compute setting on the Vercel screen; check Default compute = 0.25 CU in the Neon console; Free = 100 CU-hours per project (check spec 07's cost note). Resource Name = `<slug>`. Connect a Project: All Environments, "Create database branch for deployment" Production and Preview **unticked**, prefix empty, Sensitive off. ~30 variables, only `DATABASE_URL` used; at launch mark the unused credentials Sensitive and leave them (O8). "Lakebase" wording. Region label mapping. | D14 | [x] (spec 07 already says 100 CU-hours: not edited) |
| R8 | B3 | Add Domains: type only `www.<domain>` with "Redirect apex to www" ticked. Use the DNS values Vercel shows (project-specific), no trailing dot at Squarespace. Delete "Squarespace Defaults" **before** adding Vercel's records. `CLIENT_EMAIL` = the client's inbox, not **any** `@latzwebdesign.com` address. OG image (F28). `siteUrl` step goes away with F1. Revalidate → 300 moves into B4. No separate redeploy if the B4 commit is pushed after the env changes. Protection "Standard Protection". | D14, N B3 | [x] |
| R9 | B4 | Fail test first: revalidate 10, then another non-300 value, both block; then 300 passes. Page cache raised (F29). | D14 | [x] |
| R10 | B5 | Neon query 2 targets the converted session (`WHERE converted ORDER BY started_at DESC LIMIT 1`). Expected events: `page`, `click` ("cta: <text> (navbar)"), `form_start`, `lead`. Skip Vercel custom events on Hobby. | D14 | [x] (also the /design checks: A4 step 10, B5 step 5) |
| R11 | B1 | Transfer still ⏳ (skipped in the rehearsal; first real client verifies). | D14 | [x] |
| R12 | doc 10 | Rename "B1/B2" decision labels to 0019/0020; S2 needs a failing Sanity read (offline), not blanked keys; S4 is a code-level test (no select field in the default form). | N§2 1, 13, 14 | [x] |
| R13 | Session rules | Plain Allow only; Windows sleep / lid settings for Remote Control (S14). Approving a Jordan-only script from the phone counts as Jordan running it, if he reads the exact command and uses plain Allow (O9). | D14 | [x] (CLAUDE.md + HANDBOOK Working habits: the runbook has no session-rules section) |

### 2g. End of Pass A

| # | Item | ✓ |
|---|---|---|
| X1 | **Doc-consistency pass:** grep for `<slug>@latzwebdesign.com`, "catch-all", "Only Preview Deployments", "Form Submissions", "Manage Content", `CLIENT_NAME` wording, screenshots-only wording that 1.7.2 touches, `image{ asset->{url}, hotspot }` without alt. Runbook B4 "ButtonLink styled": name the check after `buttonStyles.js` (added in session 1). | [ ] |
| X2 | `npm run build`, `lint`, `check` in the starter; expected `check` result matches F21. | [ ] |
| X3 | Bump to **1.7.2** on `release/1.7.0` (O12), CHANGELOG, merge to main; Jordan pushes. Project copies of 09 and 10 updated from the starter. | [ ] |

---

## 3. Feature 1.8.0 (Pass B): Figma-first build flow (locked Dec 5 ~23:10)

Branch `release/1.8.0` from main (O12). Base: doc 11 (decisions 1-11, build flow, "Order to ready"). Rewrite `prompts/starter-1.8-figma-mcp-prompt.md` from doc 11 + this section.

**Accuracy rule for all Figma data (Jordan, Dec 5):** Figma data reaches the project exactly as the MCP returns it. Claude never retypes, condenses or "summarises" Figma content into a file; anything shortened is produced by a script with fixed rules, and the full original stays next to it. When Claude needs something the stored data doesn't hold, it reads Figma fresh rather than reconstructing it. (A Figma REST API store with automatic change detection is pinned for later: N16.)

| # | Item | Source | Docs | ✓ |
|---|---|---|---|---|
| B1 | **`.mcp.json` committed** (S3); Figma read tools allowed, write tools denied in committed `.claude/settings.json` (exact split: N§3 5; `create_session` allowed; `send_feedback` denied); `new-client` copies it; check the project-server approval prompt on a fresh client. | D11 d1, N§3 4, 5 | HB, CM, RB A1, A5.1 | [ ] |
| B2 | **`docs/figma.json`** (the one place a project keeps its Figma links, J1): `{ file, styleGuide, pages }`, page = link or `{ desktop, mobile }`; dynamic routes keyed as written (`blog/[slug]`, filename-safe `blog-slug`); a `shared` map (component → source nodes); section map with `figmaName`. `npm run docs` reads it, reports mobile frames, cross-checks build-plan pages. A5.1 shrinks to the file / style guide link + Jordan confirming Claude's page map. | D11 d2-3, N§3 1-3, 9-13, 26, 31, J1 | RB A5.1, SH, HB, DR, build-plan template | [ ] |
| B3 | **`scripts/figma-frames.mjs` (exact, not a summary):** every page-level `get_metadata` result is saved to a file as Claude Code received it (`docs/figma-cache/raw/<node>.xml`). The script then derives a reading view by fixed rules, never by judgment: every text layer verbatim, every frame name + node ID + size + position, the nesting; it leaves out only vector path data and collapses subtrees that are byte-identical (e.g. the nav repeated on each page), recording how many times they repeat. It recurses into symbols and flags empty card frames (copy hidden in nested instances) so the skill takes a screenshot instead of guessing. Rerunnable from the raw file at any time. Per page frame, never per Figma page. | D11 d11, N§3 6, 24, 29, Jordan | HB, SK:schema | [ ] |
| B4 | **`/theme` from Figma:** no screenshots needed; Fontshare fetched by slug (zip → WOFF2 + licence → `next/font/local`, idempotent; other sources stop with a message); spacing scale from Figma variables or repeating sizes; named aspect ratios; never reuse Tailwind numeric keys with other values (`w-10` = 160px); letter-spacing in `em`; `fontStyle` / `textTransform` per style incl. h1-h6; `.text-h1`…`.text-h6` size-only classes (S12); buttons: "on light = on <colour>" read from the guide; colour wording when hexes come from Figma; loads `figma-design-to-code` (or folds its rules in). CLAUDE.md guardrail: a client's scale may carry added steps. Mobile clamp minimums from mobile frames stay Later (O14). | D11 d8, d10, N§2 19-22, 53, N§3 14-22, 34 | SK:theme, CM, HB, RB A5.2, font licence note in hand-off | [ ] |
| B5 | ★ **Dark-site mode:** one `siteTheme: 'light' | 'dark'` token → body background/text, nav default (`DARK_NAV_EVERYWHERE`), mobile panel theme + `PANEL_ICON`; `/design` previews, `ContactForm` (typed text invisible on a dark site today), `BaseModal`, `ModalOverlay` read colour slots, not literal `dark` / `white`; `ColorPalette.js` stops using `text-sm` / `text-xs`. Any dark-themed client hits this. | N§2 24, P9 | SK:theme, CM, HB | [ ] |
| B6 | **`/schema` split:** analysis session (Figma reads only, grilling rounds per doc 12 #2, writes **`docs/schema-plan.json`**, the only source (section map, copy per section, shared components, every decision with options, recommendation and answer, every open question with its owner, in a shape the C7 answer form can render); a script generates `docs/schema-plan.md` from it for Phases 1-3 to read (S15 one source). Jordan answers on the build page (C7) and pastes the copied answers back; Claude writes them into the JSON and reruns the render. Until C7 exists, Jordan answers in chat. Jordan no longer edits answers into the markdown (the rehearsal did) → Phase 1 session → Phases 2-3 + seed session; Phase 3 stubs standard (S6), hero stub renders `<h1>{heading}</h1>`; "traps after Phase 2 are expected" line; `siteSettings` query folder named; hours and seoSettings seed (P5, P8); end CTA pattern (P11); reads the SEO plan if C3 ran. | D11 d11, D12 #2, N§2 30, 34, 35, 37, S15 | SK:schema, PT, SD, RB A5.3, HB, SH, DR (schema-plan.json shape) | [ ] |
| B7 | **Scaffolding scripts, split by job:** `new-page` learns **dynamic routes** (creates `app/(site)/<route>/[slug]/page.js` from the P2 pattern: guarded `generateStaticParams`, `notFound()`, title fallback, detail + slugs queries, `presentation.js` mainDocument); `new-section` puts sections into any page file, including **shared components** (`figma.json` `shared` → one stub in `components/ui/`, wired into every page that uses it) and dynamic-route pages (by route key). `add-blog` (P14) calls both. | N§2 36, INV §5 7, Jordan | HB, SK:section, SK:schema, PT | [ ] |
| B8 | **`/section`:** reads `figma.json`; desktop + mobile frame, stacked mobile otherwise; no tablet frame → Claude picks an in-between layout and says so; `get_design_context` on the smallest node that answers (includes the screenshot); one section-spacing rule (replaces the interim "drop top padding"); snaps listed; masks for single-colour icons; icons convention (N6, P12); accessibility rules from C1 once they exist. Must be solid on its own: B21 runs it inside workers. | D11 d2a, d8, d9, N§3 30, 36, 44, 46, 47 | SK:section, CM, HB, RB A5.5 | [ ] |
| B9 | **`/review`:** Figma comparison as its own axis (doc 12 #1: Spec, Standards, Design as parallel fresh reviewers, reported side by side; Accessibility joins in C1); big diff read from a saved file. **Each axis writes its findings as JSON** (`docs/reviews/<date>-<scope>.json`: axis, severity, file:line, finding, suggestion; shape-checked, S15), and the chat summary stays short; the side-by-side view is the build page's Review tab (C7, rendered by script). Until C7 ships, the JSON is the record and the chat summary is the view. | N§3 48, 49, D12 #1, S15 | SK:review, AG, HB, DR (`docs/reviews/`) | [ ] |
| B10 | **`npm run report`:** section list from `figma.json`, collections, dynamic routes; **`--json`** output (feeds the build page, C7). | N§2 33, N§3 38 | HB | [ ] |
| B11 | **Session handoff:** `docs/build-notes.md` template; every skill starts by reading it (+ build plan, figma.json, schema plan) and ends by updating it, asking Jordan to check the indicator and printing the next-session kickoff; targeted reads (never a whole history file). | D11 d11, N§3 36 | all skills, RB A5, SH, HB, CM | [ ] |
| B12 | `report` / `check` flag Tailwind classes the theme doesn't define, and list arbitrary values (the starter still carries three pre-existing ones: `min-h-[70svh]` in NotFoundContent, `z-[9999]` in Logo, `w-[4rem]` in MobileNavbar; replace them with theme keys here). | N§2 51, D14 | HB | [ ] |
| B13 | `email-domain --verify` checks public DNS first (each Resend record ✓/✗, root SPF, `_dmarc`). | D14 | RB A6 | [ ] |
| B14 | `check --launch` compares Sanity CORS against exactly localhost:3000, apex, www. | D14 | RB B3, B4 | [ ] |
| B15 | `npm run figma-asset <url> <path>` (Figma asset URLs only, writes only in `public/`), allowed once; no curl prompts. | D13 | HB, CM | [ ] |
| B16 | Docs + release: runbook A5 rewrite, HANDBOOK, README, CLAUDE.md, START-HERE, doc 11 → `docs/specs/11-...`, decision record, CHANGELOG, `bump -- minor`; doc-consistency pass. | D11 | all | [ ] |
| B17 | **Quick check** on a fresh throwaway (doc 11 "Order to ready" list) **plus one section of a second page** (the rehearsal built one page only). | D11, INV | – | [ ] |
| B18 | **Rich text (Portable Text), generic:** a starter `PortableText` renderer (theme classes, headings one level under the page h1, quotes, lists, links, inline images with alt + caption), a shared query fragment (P10), a rich-text field partial, and seed support for blocks (`style`, `children`, `marks`, `markDefs`, `text`, `listItem`, `level`). Any client with long-form copy needs it. | N§2 10, 25, 32 | PT, SD, SK:schema, SK:section, CM, HB | [ ] |
| B19 | **Figma data store (J1), MCP-based, exact:** the schema analysis saves every page's `get_metadata` result once (B3), and every `get_design_context` result is saved per node (`docs/figma-cache/<node>/`: the code as received, plus the screenshot when the tool returns it as a file). Saved as Claude Code received it; Claude never rewrites or condenses an entry. Skills read the store first and call Figma only for what isn't there. Each entry records the date read. **Refresh:** when Alyssa changes a frame (Ready for dev → Changed, doc 11 d6), `npm run figma-refresh <page or node>` deletes those entries so the next read is live. | D11 d6, N§3 43, J1, Jordan | SK:section, SK:schema, SK:review, HB, RB A5 | [ ] |
| B20 | **Seed images from Figma (J9, was pin N4):** the schema analysis records each image's node; `npm run seed -- --images` downloads them once into `docs/seed/images/` (gitignored), uploads to Sanity, links to their fields; fill-empty (never replaces a client upload), no duplicate upload (file hash), tagged `placeholder-` so they're easy to find and replace. | D00, J9 | SD, SK:schema, HB, RB A5.4 | [ ] |
| B22 | **Output-format rule (S15) in the starter:** a new decision record stating the rule (markdown for agent input, HTML for people, JSON as the data behind every view, scripts render repeating reports, Claude never reads HTML as input) and one CLAUDE.md line so every skill follows it without being told. Skills that produce something a person reviews write JSON and leave the HTML to a render script; skills never read the rendered HTML back. **One source:** a plan with both a markdown and an HTML view keeps only the JSON; render scripts (`scripts/render-*.mjs`) generate both views, and generated files carry a "generated, edit the JSON" header. **Shape checks:** each JSON file type has a small schema in the starter and a validator that `npm run check` runs (bad or missing fields fail with the file and field named). **Exception spelled out:** no HTML document as Claude input, but checking the rendered site with scripts or narrow commands (curl + tag counts, axe, screenshots) is fine. Applies to B6, B9, B10, C3, C7, C8. Scripts may read HTML (e.g. the CMS guide checks); the rule is about what goes into Claude's context. **Built first in Pass B**, so B6 and B9 follow it from the start (listed before B21, which stays last). | S15 | DEC, CM, HB | [ ] |
| B21 | **Orchestrator `/page <page>` (was pin N2), last item of Pass B, built only after `/section` passes B17.** A lead session runs one fresh worker (`.claude/agents/section-worker.md`) per section, in page order, one after another; each worker runs `/section`'s steps and returns a short report (files, snaps, Figma calls, anything unsure); the lead updates `build-notes.md` after each section (a stopped run resumes), then runs `/review` once; Jordan checks the whole page once. **Calibration stop** after the first section on a new client. **Use on a real client:** build the first page with `/section` one at a time (theme and component mistakes caught early), then `/page` for the rest. **Risk check first:** the Figma tools and project permissions must work inside workers; if not, `/section` stays the way to build and the orchestrator is fixed later. Parallel / multi-page runs stay Later. | D00, D11 d11, videos/02, Jordan | new SK:page, AG (worker), HB, RB A5.5, CM | [ ] |

---

## 4. Feature 1.9.0 (Pass C): client-facing (locked Dec 5 ~23:20)

Branch `release/1.9.0` from main (O12). Ships before the first real client (O15). What clients see or what protects them, plus Jordan's build page and the HANDBOOK phases (both pulled forward from the pins). The WCAG research (O16) happens in a planning chat before this pass starts.

| # | Item | Source | Docs | ✓ |
|---|---|---|---|---|
| C1 | ★ **WCAG 2.2 AA across the starter (J6).** (1) **Research first** (planning chat, O16): every WCAG 2.2 A + AA success criterion mapped to what it means for this stack (Next.js, Tailwind, Sanity content, forms, navigation, modals, images, motion, focus, target size, contrast), saved as `reference/wcag-2.2-aa.md` and copied into the starter as the rule source; Claude Code works from that file, not from memory. (2) **Audit + fix** every starter component and page against it (nav + mobile menu, ContactForm + errors, modals, skip link, focus styles, focus not obscured, target size 24 × 24, headings, landmarks, link text, alt, reduced motion, colour contrast from tokens). (3) **Built into the flow:** `/theme` checks token contrast pairs; `/section` follows the rules; `/review` gets an Accessibility axis; an automated check (axe-core against the running site) in `check --launch`, plus a short manual checklist for what tools can't test (keyboard path, screen reader pass, zoom 400%). (4) The accessibility statement claims WCAG 2.2 AA (C2). **Honest limit:** automated tools catch part of WCAG; "conformance" = automated checks pass + the manual checklist done + content rules the client follows (alt text, headings), documented in the CMS guide. 2-3 sessions. | J6, F6 | new reference doc, SK:theme, SK:section, SK:review, AG, CM, HB, RB B4, cms-guide | [ ] |
| C2 | ★ **`/legal` skill (S9, was pin N10):** builds the privacy policy and the accessibility statement from facts, not boilerplate. A script gathers: build plan (Standard / Custom: payments, booking, newsletter, embeds, member areas), the code (form fields, Insights/Neon, Vercel Analytics, Resend, Sanity CDN, font loading, embeds, third-party scripts, `ignoredReferrers`), SEO Settings (name, address → state, email), org type (private business: ADA Title III, voluntary commitment; government / public body: ADA Title II, required). Claude writes both pages from a fixed section list, naming only what the site does; a check verifies every provider is named, nothing absent is claimed, date set, no placeholders; `check --launch` blocks until it has run. Ports `reference/privacy-accessibility-generator.md` to the starter (theme classes not arbitrary spacing, one h1, writes the existing legal pages). Counsel-review note kept. | J5, J6, N§2 46-48, reference doc | new SK:legal, RB A5.6, B4, HB, CM, CL | [ ] |
| C3 | **`/seo` skill: SEO plan + client approval (J7).** Runs after A0: reads the build plan, business facts, location and services, researches the market (competitors, local search terms) and writes **`docs/seo-plan.json`**, the only source (S15), with a script generating `docs/seo-plan.md` from it for later skills to read: primary keyword per page, title + description per page, H1 guidance, local SEO (NAP, Google Business Profile, hours), schema, internal links, image naming, and a **status per page: proposed / approved / changed by client**. A script renders the **client-facing page** from the JSON (on brand, zero Claude tokens) that Jordan can send for input or approval; client feedback updates the status in the JSON and the page re-renders. The same JSON later feeds the Portal (N15). The build (seed SEO copy, A5.6) uses the plan unless Jordan changes it. **Honest limit:** no keyword-volume data source without a paid tool; the skill states where numbers would come from. Includes J2: logo and brand file names from the primary keyword (e.g. `stevens-point-plumbing-logo.png`), small but free. | J7, J2, S15 | new SK:seo, SK:schema, SD, RB A0/A5.6, HB, DR (seo-plan.json) | [ ] |
| C4 | **Client-facing live preview page (J8).** Rework `/design` into the page clients see on the preview link: on brand, impressive, plain language: their colours, type, buttons and components, which pages are ready to look at (links), what's next. The ✦ link becomes a small, polished "Design preview" button. Jordan's dev tools (raw token tables, checklist) move to a separate dev-only view. Visible on localhost + preview host only (S4). Reads the same build data as C7 (one data source, two views). | J8 | SK:theme, HB, SH, RB A4/A5.2 | [ ] |
| C5 | **Studio branded to the client (J3):** `/theme` also writes a Sanity Studio theme from tokens (brand colours for accents, buttons and navbar; the client's font if it loads in Studio), with contrast checked so Studio stays readable. Studio logo per F13. | J3 | SK:theme, HB, RB A5.6 | [ ] |
| C6 | **`/cms-guide` skill (was pin N3):** the full per-client guide, template + Claude-written content + checking script (doc 00 entry); Leads section; labels "Edit Content" / "Leads"; WOFF2 copied to `public/fonts/` (N§2 55); on brand; documents the client's accessibility duties for content (C1). | D00, N§2 52, 55 | new SK:cms-guide, HB, RB B6 | [ ] |
| C7 | **Build page `localhost:3000/build` (was pin N1, pulled forward by Jordan Dec 5):** Jordan's living view of the build, dev-only (S4), read fresh from the project's files every time it opens, so it's never stale. Tabs: **Plan** (pages, sections, fields, copy status, from `docs/schema-plan.json`), **Studio** (types, fields, groups as actually built, from `sanity/schemaTypes/`, `structure.js`, `presentation.js`), **Progress** (each page's sections: placeholder / built / reviewed, from `npm run report -- --json`, `figma.json`, page files), **Decisions & questions** (decided, changed, open, by owner: Alyssa / client / Jordan, from `schema-plan.json` and `build-notes.md`), with an **answer form**: Jordan picks the recommended option, another option or types his own for each open decision, then a **"Copy answers"** button gives text to paste back into Claude Code (read-only page, no write-back; depends on B6's JSON shape), **Review** (each `/review` run's axes side by side with severity colours and file:line links, from `docs/reviews/*.json`; depends on B9). Styled from the client's tokens. A script feeds it (zero Claude tokens); skills end with "check localhost:3000/build". One data layer shared with C4. Prototype: "Hobs Schema Plan" artifact. Follows S15: rendered from JSON by a script; Claude never reads the page. | D00, J8, S15 | HB, SH, RB A5, CM, SK:schema (answer paste-back), SK:review | [ ] |
| C8 | **HANDBOOK "every phase" section (was pin N5, pulled forward by Jordan Dec 5):** one card per runbook step (A0-A6, A5.1-A5.6, B1-B6): what it is, who does it (Jordan / script / skill), what it runs (skills, scripts, Figma tools + expected calls), reads → writes, off-machine steps, checks that must pass, session boundary, what's next. **Generated from one data file** (`docs/phases.json`) that also feeds runbook 09's step list and the build page's Progress tab (C7), so the three never drift; `bump` / `check` flag a phase a skill or script names that the data file doesn't. Built last in Pass C, when the flow is final. | D00 | HB, RB (step list), C7, CM | [ ] |
| C9 | Docs + release for 1.9.0; doc-consistency pass; quick check on a throwaway (statement and policy generated, axe check passes, preview page on the preview host and 404 on a live-domain build, build page shows all five tabs incl. the answer form's Copy answers and a Review run, HANDBOOK phases match the runbook). | – | all | [ ] |

---

## 5. Pins (locked Dec 5 ~23:20)

| # | Pin | Note | When |
|---|---|---|---|
| ~~N1~~ | Build page | **Moved into Pass C as C7** (Jordan). | – |
| ~~N2~~ | Orchestrator | **Moved into Pass B as B21** (Jordan). | – |
| ~~N5~~ | HANDBOOK phases | **Moved into Pass C as C8** (Jordan). | – |
| N6 | Icons and brand assets convention + icon registry + Studio picker (doc 00) | Convention decided; icon cards and masks folded in (O5, P12). Convention text in B8; registry + picker later. | Convention B, picker later |
| N7 | `gh repo create` in `new-client` (doc 00) | | Later |
| N8 | `npm run dev-deploy` (doc 00) | Removes the error-prone env-var copy at A3/A4; first pin to pick up after the first client. | Later |
| N9 | `new-client` writes a client README (doc 00) | | Later |
| N12 | **Leads as a light CRM (J4):** a custom Studio view for leads: clean list with status columns or a board (New / Contacted / Won / Lost), a lead card with contact actions (call, email), source and journey at a glance, job value, notes, on brand. Builds on 1.6.0 lead fields; feeds Client Insights Phase 2. | J4 | Own release after Pass C, with Insights Phase 2a |
| N13 | **Design directions round (J10):** Alyssa's two directions (hero + a section or two) built in real code as `/preview/direction-a` and `-b` for the client to compare; after the pick, the full design arrives and a refresh step (`figma.json` round 2, B19 refresh, rerun `/theme` + affected sections) moves the build onto it. Changes the A5 flow; needs B2 / B19 first. | J10 | Later |
| N14 | **Comments on the preview link (J11):** client, Jordan and Alyssa leave comments pinned anywhere on the preview site. Check Vercel's built-in comments (Vercel Toolbar) on the preview host first, before building our own. | J11 | Later (quick look at Vercel first) |
| N15 | **Portal integration (J14, merges doc 00 "build reports in the Portal"):** per-client plan / guide page (plan-guide.html) generated from the project's data files and shown in the Portal. Rule stays: the starter never depends on the Portal. Ready now because every report keeps its data as JSON next to its HTML (S15: `schema-plan.json`, `report --json`, `docs/reviews/*.json`, `seo-plan.json`, `phases.json`). | J14, D00 | Portal rebuild |
| N16 | **Figma store through Figma's REST API (Jordan, Dec 5: "keep the MCP, flag the API for later"):** a script reads Figma's exact JSON with a personal access token (`.env.local`), no Claude in the loop: exact text, sizes, padding, colours, fonts, auto layout; frame images rendered by the API for screenshots; **automatic change detection** by comparing stored data with Figma's current data, so `figma-refresh` knows which frames changed. The MCP stays for `get_design_context` while building. Check first: Dev-seat token access to Alyssa's team files, and API rate limits. | Jordan | After the first client |

---

## 6. Alyssa (design-file practices, every client) (locked Dec 5 ~23:25)

Name section frames and image/icon layers · final frames on one page named `<Page>-Desktop` / `<Page>-Mobile` · auto layout · colour (incl. hover states), text **and spacing** variables · mobile heading sizes (mobile frames reused desktop sizes) · components for repeats, one component with variants for repeated graphics · buttons always in the guide's button styles · edit in place, "Move to page", Ready for dev · loose exploration frames off the final page · her WCAG-conscious design (contrast, target sizes, focus states drawn) matches C1: ask her to include focus and error states in the style guide.

**Parked for the Hobs project (not starter work):** the Hobs-file items (phone conflict, Powersport Sales, map graphic, service titles, blog hero heading, specials copy, post author, `Group 6`, footer logo export, hero blur, stray blog row, hidden hero CTAs, frame names, "Paragraph Small" font, "Flourescent" spelling) and client asks (review link, blog posts, public email) live in `reference/hobs-schema-plan.md` §6 and the rehearsal notes §3 8.

---

## 7. Later (after this round and the first real client) (locked Dec 5 ~23:25)

- Starter tests at four seams wired into `check` and `bump` (doc 12 #4).
- Retro environment categories (doc 12 #5); CLAUDE.md / SKILL.md writing-for-agents audit + reviewer standards file (#6); ADR bar + delete-superseded (#7).
- On-demand revalidation from a Sanity webhook (O7).
- Parallel / multi-page orchestrator in worktrees (after B21 proves sequential).
- Seed schema scan through the real schema instead of literal `name:` strings (N§2 26).
- `/theme` mobile clamp minimums from the mobile frames (N§3 35, 41; O14).
- Vercel Cron Jobs → Schedules once it leaves beta.
- `--verify` status wording ("not_started" then "pending" in one run).
- Card-link `cta_click` wrapper for whole-card links (N§3 42).
- Pins N6 (registry + picker), N7-N9, N12-N16 (section 5).

---

## 8. Decisions (all settled by Jordan, Dec 5 ~23:25)

| # | Question | Decision | Where it lands |
|---|---|---|---|
| O1 | Blog as a starter module? | **Opt-in `npm run add-blog`**, off by default; a blog becomes Standard in the build plan. | P14, B7 |
| O2 | Collection SEO title fallback | **In code:** BPM falls back to the document's own title; pattern documents it. | P2, F3 |
| O3 | Tertiary button = text link + arrow | **Yes, starter default for `tertiary-*`;** `/theme` restyles or removes it. | P3 |
| O4 | Shared end CTA | **Pattern in `patterns.md`** with `PhoneButton`; markup per client. | P11, B6 |
| O5 | Icon cards / decorative masks | **Folded into N6** (content icons = curated set + select field; masks = single-colour rule). | P12, B8 |
| O6 | `ProjectChecklist.js` removal | **Moves into the checklist folder;** `/design` link only while the page exists. | F9 |
| O7 | Page cache at launch | **Raised at launch like the SEO cache,** `check --launch` verifies; webhook later. | F29, R9 |
| O8 | Neon's unused credentials | **Mark Sensitive, leave them.** | R7 |
| O9 | Approve-from-phone for Jordan-only scripts | **Counts as Jordan running it,** with plain Allow after reading the exact command. | R13 |
| O10 | Orchestrator | **B21, last in Pass B,** after `/section` passes B17. | B21 |
| O11 | Node | **Pin `engines` to `24.x`.** | F26, R3 |
| O12 | Release naming | **Pass A on `release/1.7.0` → 1.7.2, merge to main; Pass B on `release/1.8.0`, Pass C on `release/1.9.0`, each from main** (decision 0010). | X3, §3, §4 |
| O13 | Git guardrail hook | **Pass A.** | F27 |
| O14 | `/theme` mobile clamp from mobile frames | **Later.** | §7 |
| O15 | Release split | **A, B, C, all before the first real client.** | Pass legend |
| O16 | WCAG research | **Planning chat before Pass C,** producing `reference/wcag-2.2-aa.md`. | C1 |
| O17 | Figma store | **MCP under the accuracy rule;** API store pinned (N16). | §3, N16 |

---

## 9. Jordan's rehearsal notes (Dec 5), where each went

| # | Note (short) | Bucket | Where |
|---|---|---|---|
| J1 | Figma links in one place; pull and store Figma data so the MCP isn't called every time, unless design changed | Feature (decided, extended) | B2, B3, B19 (API later: N16) |
| J2 | Logo file name = the home page's main keyword | Feature | C3 |
| J3 | Studio in the client's brand (colours, fonts) | Feature | C5 |
| J4 | Leads as a better document, closer to a CRM, on brand | Pin | N12 |
| J5 | Privacy policy built around what the site does | Feature | C2 (S9) |
| J6 | Accessibility statement + the sites themselves to WCAG 2.2, researched, easy for every client | Feature | C1, C2 |
| J7 | SEO strategy skill + client approval; build uses it unless changed | Feature | C3 (Portal later: N15) |
| J8 | `/design` on the preview link: more client friendly and impressive | Feature + Fix | C4, S4, F8 |
| J9 | Seed images from Figma | Feature | B20 |
| J10 | Two design directions built in code, then a refresh to the full design | Pin | N13 |
| J11 | Comments on the preview link (client, Jordan, design) | Pin | N14 |
| J12 | Icons | Pin (parked) | N6 |
| J13 | Favicon + OG image: which one actually works | Fix | F28 |
| J14 | Portal: plan-guide per client, shown in the Portal | Pin | N15 |

---

## 10. Plan from here (doc 15 steps, updated)

3. ~~Review this doc, settle section 8.~~ ✅ Done Dec 5 ~23:25.
4. **Same page:** Jordan drops this file into the starter as `docs/specs/16-starter-next-version.md` (the first Pass A session commits it). In this Project: fold doc 13's unfolded decisions into doc 11; doc 00: N1, N2, N5 marked moved (C7, B21, C8), N12-N16 added. Project copies of runbook 09 and doc 10 are refreshed from the starter after Pass A (X3), since Pass A rewrites both.
5. Pass A (1.7.2), ~3 sessions. Session 1 ✅ (§11). ← next: session 2
6. Pass B (1.8.0), ~4 sessions incl. B21. Quick check B17.
7. WCAG research (O16), then Pass C (1.9.0), ~5-6 sessions incl. C7 and C8. Quick check C9.
8. Starter ready for any client. Roughly 12-13 Claude Code sessions plus the WCAG research chat.

---

## 11. Build log

| Date | Session | Commits (on `release/1.7.0`) | Done | Notes |
|---|---|---|---|---|
| Dec 5-6 | Pass A 1 + 1b | `6b2edba` spec 16 · `f2f03a6` P1, P2, O2 · `e7d1f07` follow-ups · `3ee45c1` P3 (decision 0026), P4 · spec line · `68ba1c0` P5, P6, P8 · `120c3c1` P7 | P1-P8, O2 (part of F3) | BPM item-title fallback applies to dynamic routes only (static singletons keep the site default). `ButtonLink.js` no longer styled per client: the `STARTER TEMPLATE BUTTON` marker lives in `buttonStyles.js`; `hasArrow()` export added; 0016 superseded by 0026, 0011's ButtonLink part only. Starter tertiary look is a placeholder (`gap-0.5`, `hover:opacity-75`). PhoneButton default variant `primary-on-light`. Image arrays keep `{ _key, alt, image{...} }`; single images use `altField`. seoSettings seed file holds name, phone, email, address, hours, serviceAreas; no public email in the design → `_todo`, never a `@latzwebdesign.com` stand-in. Logo alt from `siteName` passed SiteShell → navbars and Footer; footer slot points at `business-name.png` until a client has its own. Starter runbook 09 copy edited at A5.6 (logo files, ask the client for every seed `_todo` business fact): fold into the Project master when 09 is refreshed after Pass A. Not pushed yet (Jordan pushes). |
