# 09: New client setup runbook (starter 1.6.x)

**Latz Web Design, Claude Code project**
**Written:** Dec 3, 2026, from the `insights-test` throwaway run (the first full setup with Client Insights Phase 1).
**Purpose:** every step from "new client" to "live site with leads and tracking working", in order, with the gotchas we hit. This is the source for the starter's `START-HERE.html` and `HANDBOOK.html` launch steps (copied in during the 1.6.1 fix round, see `claude/08-starter-1.6.1-fixes.md`). If this doc and the starter disagree, fix the starter and update this doc.

**Status of each section:** ✅ verified on `insights-test` · ⏳ written from the plan, not yet verified end to end.

---

## What each client gets (accounts and where they live)

| Thing | Where | Who owns it | Plan |
|---|---|---|---|
| Code | `C:/LatzWebDesign/CODE/Client-Code/latz-v2/<year>/<slug>` + private GitHub repo | Client (handed over) | — |
| Sanity project + `production` dataset | Created by `new-client` in the client's Sanity org (or `--org <id>`) | Client | Free unless they need more |
| Vercel project | The client's own Vercel team | Client | **Pro** (needed for custom events in Web Analytics) |
| Neon Postgres (journeys) | Added through the Vercel Marketplace in the client's Vercel team | Client | Free (see spec 07, "Journey store cost") |
| Resend | Client's own API key | Client | — |

Test/throwaway clients: put the Sanity project in the "Latz Test Client" org (`--org obe0ky18u`), and use a Vercel Hobby team. Hobby can't show custom events in the dashboard (everything else works).

---

## 1. Create the client ✅

In the **starter** folder, on **main** (the starter must be clean: `new-client` clones the current branch's committed code):

```
npm run new-client -- --name "Client Name" --domain clientdomain.com
```

- Slug comes from the name. Folder: `latz-v2/<year>/<slug>` (from `LATZ_CLIENTS_DIR`).
- `--org <sanityOrgId>` to put the Sanity project in an existing org. Without it, a new org is created.
- Leave `--domain` out only if there's no domain yet. Then set `NEXT_PUBLIC_SITE_URL` by hand later (step 6), or the sitemap and metadata use example.com.
- It may open a Sanity login in the browser.

**Check the output:**
- `✓ latz-starter v<version> (<commit>)`: the version you expect.
- `✓ Project created: <id> (dataset: production)`, `✓ CORS: http://localhost:3000`, viewer + editor tokens.
- `✓ FORM_TOKEN_SECRET generated`, `✓ CRON_SECRET generated`.
- `Committed on main (not pushed)`.
- The LF/CRLF warnings on Windows are harmless.

## 2. Local env (`.env.local`) ✅

`new-client` creates `.env.local` in the client's root folder (hidden dot file; open the folder in VS Code). It's gitignored. Never paste its values into chat.

Fill in by hand:
- `RESEND_API_KEY`: the client's Resend key.
- `CLIENT_EMAIL`: the inbox that gets new-lead notifications.
- The "from" address in the contact config must use a domain verified in that Resend account, or emails fail (the lead still saves).

`DATABASE_URL` is added in step 5. Don't add an empty `DATABASE_URL=` line (it blocks the Neon integration later).

Run `npm run dev` → `localhost:3000` and `localhost:3000/latz-studio` to confirm it starts.

## 3. GitHub ✅

Create a private repo for the client, then in the client folder:
```
git remote add origin <url>
git push -u origin main
```

## 4. Vercel project ✅

1. In the **client's Vercel team** (Pro): Add New → Project → import the GitHub repo.
2. **Environment variables:** copy every value from `.env.local` **except `DATABASE_URL`** (Sanity values, `FORM_TOKEN_SECRET`, `CRON_SECRET`, `RESEND_API_KEY`, `CLIENT_EMAIL`, and `NEXT_PUBLIC_SITE_URL` if set). Production, Preview and Development.
3. **"Optional Integrations" screen** (shows on every client, Vercel detects the packages):
   - **Neon: Add** (step 5).
   - **Sanity: Skip.** `new-client` already created the project, tokens and CORS. The integration would create duplicates.
   - **Resend: Skip.** Clients use their own key in env vars.
4. Deploy.
5. **Analytics tab → Enable Web Analytics.**

## 5. Neon (journey database) ✅

From the integrations screen (or later: project → Storage → Create Database → Neon):

| Setting | Value |
|---|---|
| Region | **Washington, D.C., USA (East)** (same area as Vercel functions, `iad1`) |
| Managed Better Auth | **Off** |
| Realtime | **Off** |
| Plan | **Free** |
| Environments | **Development, Production and Preview: check all three** |
| Custom prefix | **Leave empty** (the code reads `DATABASE_URL`; a prefix renames it) |
| Sensitive | Optional (on = can't read the value back in the dashboard) |

**If it says "existing environment variable DATABASE_URL":** an empty `DATABASE_URL` was copied in step 4. Settings → Environment Variables → delete it, then retry.

**If you forgot an environment:** Settings → Environment Variables → `DATABASE_URL` → Edit → tick the missing ones.

Neon also adds many extra variables (`PGHOST`, `POSTGRES_*`, `NEON_PROJECT_ID`, ...). Only `DATABASE_URL` is used; leave the rest. "Needs Attention" badges are Vercel suggesting you mark them Sensitive; optional.

**Get `DATABASE_URL` onto your machine** (pick one):
- Vercel → Settings → Environment Variables → eye icon on `DATABASE_URL` → copy → paste into `.env.local` as `DATABASE_URL=postgres://...` (one line, no quotes).
- Or `npx vercel env pull .env.neon`, copy only the `DATABASE_URL` line into `.env.local`, delete `.env.neon`.
- **Never** pull straight into `.env.local`: it overwrites the file and wipes the Sanity tokens and secrets.

**Create the tables** (client folder):
```
npm run insights-db
```
Expect: 2 tables (`sessions`, `events`), 2 indexes, "0 sessions recorded so far".

**Redeploy** (Deployments → latest → ⋯ → Redeploy) so production has `DATABASE_URL`.

## 6. Site URL, protection, CORS ⏳ (being verified)

1. `NEXT_PUBLIC_SITE_URL` in Vercel (Production) = the live URL (`https://clientdomain.com`, or the `*.vercel.app` URL before the domain is connected). Redeploy.
2. **Deployment Protection:** Settings → Deployment Protection → Vercel Authentication = **Only Preview Deployments**, so the production site is public. (Server-side `lead_submitted` 401s on protected deployments.)
3. **Sanity CORS** for the live URL: sanity.io/manage → project → API → CORS origins → Add `https://<live-url>` with **Allow credentials** checked. Or in the client folder: `npx sanity cors add https://<live-url> --credentials`. Add the `*.vercel.app` URL too while it's in use.
4. **Studio → SEO Settings:** fill in the client's phone, email and site name, publish. (The footer's `tel:`/`mailto:` links and the email branding come from here.)

## 7. Custom domain ⏳

1. Vercel → Settings → Domains → add the client's domain, follow the DNS instructions.
2. Update `NEXT_PUBLIC_SITE_URL` to the domain, redeploy.
3. Add the domain to Sanity CORS (step 6.3).

## 8. Check before launch ✅ (insights parts)

```
npm run check
```
- Insights lines must pass: `InsightsCapture` mounted, contact route saves attribution, `DATABASE_URL` and `CRON_SECRET` set, cleanup cron in `vercel.json`.
- Launch blockers (CMS guide placeholder, etc.) must be cleared on a real client.
- Privacy policy effective date updated if the policy text changed.

## 9. Verify tracking on the live site ⏳

Do once per client after launch (10 minutes). Use a fresh incognito window per run (close all incognito windows first; one tab = one session).

1. **Campaign lead:** `https://<site>/?utm_source=test&utm_medium=email&utm_campaign=launch` → 2-3 pages (wait for each to load) → contact form typed by hand → submit.
   - Studio: newest lead → Status New, Source tab shows test/email/launch, journey line.
   - Email arrives at `CLIENT_EMAIL`.
2. **Neon data** (Vercel → Storage → database → Open in Neon → Postgres database → **SQL Editor**):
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
3. **Vercel → Analytics → Events** (Pro only, may take a few minutes): `lead_submitted`, `cta_click`, `form_start`.
4. **Clean up the test lead** in Studio (delete it) so the client's lead list starts clean. Test sessions in Neon can stay or be deleted.

## 10. Hand-off ⏳

- Invite the client: sanity.io/manage → project → Members.
- Teach Lead Status (New → Contacted → Won/Lost), job value, notes, the Source tab, and UTM links for ads/emails/flyers (CMS guide "Leads" section; `reference/contact-form-system.md`, "Lead tracking and status").

---

## Gotchas we hit (Dec 3 test)

- **Chrome autofill could fill the spam honeypot** and silently drop the lead (fake success). Fixed in 1.6.1: a random per-client field name (`f_` + 6 characters, written by `new-client`), the label "Leave this field empty", `inert` and password-manager opt-outs. Projects made before 1.6.1: set a random name by hand.
- **One tab = one visit, until something new arrives.** From 1.6.1 a new campaign (different UTMs, click ID or external referrer) or 30 minutes without a page view starts a new session in the same tab. A referrer from the site itself, its `*.vercel.app` URLs, localhost or a domain in `data/config/insights.js` (`ignoredReferrers`, starts with calendly.com) never does. Still use a fresh incognito window per test for clean data.
- **Dev mode is slow on first page loads** (~1s compile): wait before clicking. From 1.6.1 the same page is never recorded twice in a row (reload, remount, Strict Mode).
- **`npm run check` connects to the journey database** (1.6.1): it reports the table names and the session count, and warns on a wrong `DATABASE_URL` or a skipped `npm run insights-db`.
- **Firefox/Brave private windows send Global Privacy Control:** no journey is recorded (by design). Use Chrome incognito for normal tests.
- **Blocking site storage breaks Studio** (it needs localStorage); the public site and form still work. From 1.6.1 Studio shows "Studio needs site data allowed for this domain" instead of the Next.js error.
- **Vercel Cron Jobs are legacy** (Schedules is in beta). The monthly journey cleanup still runs on Cron Jobs (`vercel.json`); moving to Schedules is planned once it's out of beta.
- **Referrer can't be tested on localhost** (https → http drops it); test on the live site.
- **Vercel Hobby can't show custom events** in the dashboard; use the dev console locally, or a Pro team.
