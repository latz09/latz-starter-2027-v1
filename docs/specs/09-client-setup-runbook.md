# 09: New client setup runbook (starter 1.6.x)

**Latz Web Design**
**Written:** Dec 3, 2026, from the `insights-test` throwaway run (the first full setup with Client Insights Phase 1). **Updated:** Dec 3, 2026: split into **development (Jordan's Vercel Hobby)** and **launch (client's Vercel Pro team)**, which is how real clients run.
**Purpose:** every step from "new client" to "live site with leads and tracking working", in order, with the gotchas we hit. The master copy is in the claude.ai "Claude Code" Project (`claude/09-client-setup-runbook.md`); this copy lives in the starter at `docs/specs/09-client-setup-runbook.md`, and START-HERE and HANDBOOK are written from it. If they disagree, fix the starter and update both copies.

**Status:** ✅ verified on `insights-test` · ⏳ not yet verified end to end (first real client).

---

## The shape of it

| Stage | Vercel | Journey database (Neon) | Custom events in Vercel |
|---|---|---|---|
| **Development** | Jordan's account, Hobby | **None.** Not needed: the collector skips silently without `DATABASE_URL`. | Not on Hobby (dev console only) |
| **Launch** | Project moved to the **client's own Vercel team, Pro** | **Added at launch**, in the client's Pro team | Yes |

**Why Neon is added at launch, not during dev:** moving a project between Vercel teams does not carry its integrations along (they must be added again after the transfer), and moving a Marketplace database between teams is a separate step that doesn't always work. Dev traffic is test data anyway, so the client's journey history should start clean on launch day. Lead attribution (source, campaign, journey line, Status) works the whole time: it's saved on the lead in Sanity, not in Neon.

Optional: if you want to see journey data during dev, add a throwaway Neon in your Hobby project and delete it before launch. Not required.

## What each client ends up with

| Thing | Where | Owner | Plan |
|---|---|---|---|
| Code | `C:/LatzWebDesign/CODE/Client-Code/latz-v2/<year>/<slug>` + private GitHub repo | Client (handed over) | — |
| Sanity project + `production` dataset | Created by `new-client` (client's Sanity org, or `--org <id>`) | Client | Free unless they need more |
| Vercel project | Dev: Jordan's Hobby. Launch: the client's own Vercel team | Client | **Pro** at launch |
| Neon Postgres (journeys) | Added at launch through the Vercel Marketplace in the client's team | Client | Free (spec 07, "Journey store cost") |
| Resend | Client's own API key | Client | — |

Test/throwaway clients: Sanity in the "Latz Test Client" org (`--org obe0ky18u`). Current sandbox: `insights-test` (Hobby, with Neon, for Phase 2a).

---

# Part A: Development

## A1. Create the client ✅

Starter folder, on **main**, pushed and clean (`new-client` clones the current branch's committed code):

```
npm run new-client -- --name "Client Name" --domain clientdomain.com
```

- Slug comes from the name. Folder: `latz-v2/<year>/<slug>` (from `LATZ_CLIENTS_DIR`).
- `--org <sanityOrgId>` puts the Sanity project in an existing org. Without it, a new org is created.
- Without `--domain` it warns: set `NEXT_PUBLIC_SITE_URL` by hand (A4 / B3).
- It may open a Sanity login in the browser.

**Check the output:** `✓ latz-starter v1.6.1+ (<commit>)`, `✓ Project created: <id> (dataset: production)`, `✓ CORS: http://localhost:3000`, both tokens, `✓ FORM_TOKEN_SECRET generated`, `✓ CRON_SECRET generated`, `✓ honeypot field f_xxxxxx`, `Committed on main (not pushed)`. LF/CRLF warnings are harmless.

## A2. Local env (`.env.local`) ✅

Created by `new-client` in the client's root folder (hidden dot file; open the folder in VS Code). Gitignored. Never paste its values into chat.

Fill in by hand:
- `RESEND_API_KEY`: the client's Resend key.
- `CLIENT_EMAIL`: the inbox that gets new-lead notifications.
- The contact config's "from" address must use a domain verified in that Resend account, or emails fail (the lead still saves).

No `DATABASE_URL` during dev. Don't add an empty one.

`npm run dev` → `localhost:3000` and `localhost:3000/latz-studio`.

## A3. GitHub ✅

Private repo for the client, then in the client folder:
```
git remote add origin <url>
git push -u origin main
```

## A4. Vercel dev project (Hobby) ✅

1. Your Hobby account: Add New → Project → import the repo.
2. **Environment variables:** every value from `.env.local` (Sanity values, `FORM_TOKEN_SECRET`, `CRON_SECRET`, `RESEND_API_KEY`, `CLIENT_EMAIL`), all three environments. Add `NEXT_PUBLIC_SITE_URL` = the `https://<project>.vercel.app` URL (it's read at build time).
3. **"Optional Integrations" screen:** **skip all three for now** (Neon is added at launch; Sanity and Resend are always skipped: `new-client` already set up Sanity, and clients use their own Resend key).
4. Deploy. Optionally enable Web Analytics (page views only on Hobby).
5. **Sanity CORS** for the vercel.app URL: `npx sanity cors add https://<project>.vercel.app --credentials` (client folder), or sanity.io/manage → project → API → CORS origins, Allow credentials.
6. **Deployment Protection:** your choice during dev. If the client reviews the dev URL, set Vercel Authentication = Only Preview Deployments so production is viewable.

`npm run check` during dev shows warnings for `DATABASE_URL` / journey store. That's expected until launch.

## A5. Build the site

Starter build steps (START-HERE build steps: `/theme`, `/schema`, `/section`, seed, etc.). Lead attribution and Status work in dev (check a lead's Source tab in Studio after a test submit).

---

# Part B: Launch

## B1. Move the project to the client's Pro team ⏳

1. Client's Vercel team on **Pro** (created by or for the client; you're a member).
2. Dev project → Settings → General → **Transfer** → pick the client's team. Env vars, deployments and domains come along; **integrations don't** (that's why Neon is added after this step).
3. Check Settings → Environment Variables in the new team: all values present.
4. Alternative if a transfer gives trouble: import the GitHub repo fresh in the client's team and re-enter the env vars from `.env.local`.

## B2. Add Neon (journey database) ✅ (settings verified on `insights-test`)

Client's team → project → Storage → Create Database → **Neon**:

| Setting | Value |
|---|---|
| Region | **Washington, D.C., USA (East)** (same area as Vercel functions, `iad1`) |
| Managed Better Auth | **Off** |
| Realtime | **Off** |
| Plan | **Free** |
| Environments | **Development, Production and Preview: check all three** |
| Custom prefix | **Leave empty** (the code reads `DATABASE_URL`) |
| Sensitive | Optional |

- **"Existing environment variable DATABASE_URL":** an empty one got into Vercel. Settings → Environment Variables → delete it, retry.
- **Forgot an environment:** Settings → Environment Variables → `DATABASE_URL` → Edit → tick the missing ones.
- Neon adds extra variables (`PGHOST`, `POSTGRES_*`, `NEON_PROJECT_ID`, ...). Only `DATABASE_URL` is used. "Needs Attention" = Vercel suggesting Sensitive; optional.

**`DATABASE_URL` onto your machine** (pick one):
- Vercel → Settings → Environment Variables → eye icon on `DATABASE_URL` → copy → paste into `.env.local` as `DATABASE_URL=postgres://...`.
- Or `npx vercel env pull .env.neon`, copy only that line into `.env.local`, delete `.env.neon`.
- **Never** `vercel env pull .env.local` (it overwrites the file and wipes the Sanity tokens and secrets).

**Create the tables** (client folder): `npm run insights-db` → 2 tables, 2 indexes, "0 sessions recorded so far".

## B3. Domain, site URL, protection, CORS, SEO Settings ✅ (verified with a vercel.app URL)

1. Settings → Domains → add the client's domain, follow the DNS instructions.
2. `NEXT_PUBLIC_SITE_URL` (Production) = `https://clientdomain.com`. Read at build time (the tracking's own-hostname list), so redeploy after setting it.
3. **Deployment Protection** = Only Preview Deployments (production public; server-side `lead_submitted` 401s on protected deployments).
4. **Sanity CORS** for the domain (and www if used), Allow credentials: `npx sanity cors add https://clientdomain.com --credentials`.
5. **Analytics tab → Enable Web Analytics** (on Pro now, custom events show up).
6. **Studio → SEO Settings:** phone, email, site name, publish. The footer shows phone and email as tracked links; email branding comes from here.
7. **Booking or payment provider?** Add its domain to `data/config/insights.js` (`ignoredReferrers`; starts with `calendly.com`), commit.
8. **Redeploy** (Deployments → latest → ⋯ → Redeploy) so production has `DATABASE_URL` and the final site URL.

## B4. Check before launch ✅

```
npm run check
```
- Must pass: `InsightsCapture` mounted, attribution saved, `cta_click`, cleanup cron in `vercel.json`, `DATABASE_URL` and `CRON_SECRET` set, **journey store reachable** (tables + count), honeypot autofill-safe / unique / inert, `NEXT_PUBLIC_SITE_URL` set (https, not example.com/localhost).
- Launch blockers cleared: CMS guide, ButtonLink styled, design checklist page removed, etc.
- Privacy policy effective date correct.

## B5. Verify tracking on the live site ✅ (on vercel.app) ⏳ (on a custom domain + Pro)

10 minutes, fresh incognito window per run.

1. **Campaign lead:** `https://clientdomain.com/?utm_source=test&utm_medium=email&utm_campaign=launch` → 2-3 pages → contact form → submit (autofill is fine).
   - Studio: newest lead → Status New, Source tab test/email/launch, journey line.
   - Email arrives at `CLIENT_EMAIL`.
2. **Neon** (Vercel → Storage → database → Open in Neon → Postgres database → **SQL Editor**):
   ```sql
   SELECT id, started_at, source, medium, device, converted, page_count, exit_path
   FROM sessions ORDER BY started_at DESC LIMIT 5;
   ```
   ```sql
   SELECT seq, type, path, label FROM events
   WHERE session_id = (SELECT id FROM sessions ORDER BY started_at DESC LIMIT 1)
   ORDER BY seq;
   ```
   Top session: test / email / converted = true / correct page count.
3. **Vercel → Analytics → Events** (a few minutes): `lead_submitted`, `cta_click`, `form_start`. ⏳ First time on Pro: confirm on the first real client.
4. **Clean up:** delete the test lead in Studio. Optionally clear test sessions: `DELETE FROM events; DELETE FROM sessions;` (only right after launch, before real traffic).

## B6. Hand-off ⏳

- Invite the client: sanity.io/manage → project → Members.
- Teach Lead Status (New → Contacted → Won/Lost), job value, notes, the Source tab, and UTM links for ads/emails/flyers (CMS guide "Leads" section).

---

## Gotchas we hit (Dec 3 test)

- **Chrome autofill could fill the spam honeypot** and silently drop the lead (fake success). Fixed in 1.6.1: a random per-client field name (`f_` + 6 characters, written by `new-client`), the label "Leave this field empty", `inert` and password-manager opt-outs. Projects made before 1.6.1: set a random name by hand.
- **One tab = one visit, until something new arrives.** From 1.6.1 a new campaign (different UTMs, click ID or external referrer) or 30 minutes without a page view starts a new session in the same tab. A referrer from the site itself, its `*.vercel.app` URLs, localhost or a domain in `data/config/insights.js` (`ignoredReferrers`, starts with calendly.com) never does. Still use a fresh incognito window per test for clean data.
- **Dev mode is slow on first page loads** (~1s compile): wait before clicking. From 1.6.1 the same page is never recorded twice in a row (reload, remount, Strict Mode).
- **`npm run check` connects to the journey database** (1.6.1): it reports the table names and the session count, and warns on a wrong `DATABASE_URL` or a skipped `npm run insights-db`. During development (no Neon yet) these are warnings, not blockers.
- **Firefox/Brave private windows send Global Privacy Control:** no journey is recorded (by design). Use Chrome incognito for normal tests.
- **Blocking site storage breaks Studio** (it needs localStorage); the public site and form still work. From 1.6.1 Studio shows "Studio needs site data allowed for this domain" instead of the Next.js error.
- **Referrer can't be tested on localhost** (https → http drops it); test on the live site.
- **Vercel Hobby can't show custom events** in the dashboard; they appear once the project is on Pro.
- **Integrations don't move with a project transfer:** add Neon after moving to the client's team (B1 → B2).
- **Vercel Cron Jobs are legacy** (Schedules is in beta). The monthly journey cleanup still runs on Cron Jobs (`vercel.json`); moving to Schedules is planned once it's out of beta.
- **`git restore` on an untracked file** fails and cancels the whole command: restore tracked files and `rm` new ones separately.
