# 0025. Client Insights tracking is first-party and cookieless

**Status:** Accepted (starter 1.7.0). Supersedes 0018.

**Decision:** From launch day every site records where each lead came from,
the path every visitor takes, and key actions (spec `docs/specs/07`, Phase 1).

**Capture:** `components/analytics/InsightsCapture.js`, mounted in `SiteShell`
so the 404 page is covered. A 404 landing still captures its UTMs and click ID.
- localStorage: the first touch (90 days)
- sessionStorage: the last touch, the session path and a random session ID
- No cookies, no IP or user agent stored, nothing linked across visits

**DNT/GPC:** honored. With either signal no journey is sent, and the form sends
neither `journey` nor `sessionId`, only first and last touch.

**On the lead:** the contact form saves source, path and `status` on the lead
(0019, 0023).

**Vercel custom events** stay within the Pro limit of 2 properties: `cta_click`,
`phone_click`, `email_click`, `form_start`, `not_found`, and server-side
`lead_submitted`. A click's location comes from:
1. `data-track-location`
2. the nearest `section[id]`
3. the footer, then header/nav

**Journeys:**
- Batched with sendBeacon to `/api/insights/collect`. Sent early at 25 events, to
  stay under the collector's 16 kb limit.
- Stored in the client's own Neon Postgres (`DATABASE_URL`, tables from
  `npm run insights-db`), never Sanity.
- Events dedupe by a per-event UUID. A saved lead marks its session converted
  with an upsert.
- A monthly Vercel cron (`vercel.json` → `/api/insights/cleanup`, `CRON_SECRET`)
  deletes journeys older than 13 months.
- Every piece fails silently.

**Sessions:** one visit in one tab. A new one starts in the same tab:
- when a new campaign arrives (UTMs, click ID or external referrer different
  from the last touch)
- after 30 minutes without a page view

These referrers never start a session or replace the last touch:
- the site's own hostnames (`NEXT_PUBLIC_SITE_URL` and Vercel's URL variables, in
  `next.config.mjs`)
- this project's `*.vercel.app` URLs
- localhost
- `data/config/insights.js` `ignoredReferrers`: calendly.com, booking and payment
  round trips, and the client's own preview host `<slug>.latzwebdesign.com`
  (written by `new-client`, 0021)

The same path is never recorded twice in a row.

**Neon only from launch:** development runs on Jordan's Vercel Hobby with no
Neon; the collector skips silently without `DATABASE_URL`. Neon is added
through Vercel's Marketplace in the client's Pro team after the transfer
(runbook B2): Free plan, 0.25 CU, scale-to-zero.
- `DATABASE_URL` is never in `.env.example`, never added to Vercel by hand (an
  empty one blocks the integration), and never pulled straight into `.env.local`.
- Copy it by hand, or pull it into `.env.neon` (denied to Claude) and copy the
  one line.
- `check` connects and reports the tables and the session count: warnings during
  dev, blockers with `-- --launch`.

**Planned:** the cleanup stays on Vercel Cron Jobs (legacy, still supported)
until Schedules is out of beta.

**Why:**
- Attribution only counts from the day it starts.
- Sanity's document cap (10k on Free) rules out one document per visit, and GROQ
  can't aggregate.
- Batching keeps Neon on its free plan.
- No third-party scripts keeps the "no pixels watching your visitors" position.
- Integrations don't move with a Vercel transfer, and dev traffic is test data,
  so Neon starts clean at launch.

**Consequences:**
- No pixels, GA or session-replay scripts.
- A new event keeps 2 properties or fewer unless the client has Web Analytics
  Plus.
- `@vercel/analytics` stays on 1.6.1 (0002).
- Journey table changes go through `insights-db`.
- The privacy policy's 13-month promise depends on the cron and `CRON_SECRET` in
  Vercel.
