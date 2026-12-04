# 0018. Client Insights tracking is first-party and cookieless

**Status:** Superseded by 0025 (starter 1.7.0). Was: Accepted (starter 1.6.0)

**Decision:** Every site records, from launch day, where each lead came from,
the path every visitor takes, and key actions (spec `docs/specs/07`, Phase 1).
`components/analytics/InsightsCapture.js` (in `SiteShell`) keeps first touch in
localStorage (90 days) and last touch, the session path and a random session ID
in sessionStorage. No cookies, no IP or user agent stored, nothing linked across
visits, DNT/GPC honored. The contact form saves source, path and `status` on the
lead (`contactForm`). Vercel custom events (`cta_click`, `phone_click`,
`email_click`, `form_start`, `not_found`, server-side `lead_submitted`) stay
within the Pro limit of 2 properties. Journeys go in batches (sendBeacon) to
`/api/insights/collect` and into the client's own Neon Postgres
(`DATABASE_URL`, tables from `npm run insights-db`), never Sanity. Events dedupe
by a per-event UUID; a lead marks its session converted with an upsert. A
monthly Vercel cron (`vercel.json` → `/api/insights/cleanup`, `CRON_SECRET`)
deletes journeys older than 13 months. Every piece fails silently and never
blocks a page or the form.

**Sessions (starter 1.6.1):** a session is one visit in one tab. A new one
starts in the same tab when a new campaign arrives (UTMs, click ID or external
referrer different from the current last touch: the old buffer is flushed, a new
session ID is made and the path resets) or after 30 minutes without a page view.
A referrer from the site's own hostnames (`NEXT_PUBLIC_SITE_URL`, Vercel's URL
variables, read in `next.config.mjs`), this project's `*.vercel.app` URLs,
localhost, or a domain in `data/config/insights.js` `ignoredReferrers` (booking
and payment round trips, starts with calendly.com) never starts a session or
replaces the last touch. The same path is never recorded twice in a row. Only a
saved lead (`data._id`) records a `lead` event.

**Setup:** `DATABASE_URL` is created by Neon's Vercel integration. It is never
a line in `.env.example`/`.env.local` from new-client and never copied into
Vercel by hand (an empty one blocks the integration); it's copied to
`.env.local` by hand (or pulled into a separate `.env.neon` and the one line
copied), never pulled straight into `.env.local` (that overwrites the file). Steps: `docs/specs/09-client-setup-runbook.md`. `npm run check` connects
and reports the tables and the session count.

**Planned:** Vercel Cron Jobs are legacy (still supported); Schedules is in beta.
The cleanup stays on the `vercel.json` cron until Schedules is out of beta, then
moves.

**Why:** Attribution only counts from the day it starts. Sanity's document cap
(10k on Free, no overage) would be hit by one document per visit, and GROQ can't
aggregate. Batching keeps Neon on its free plan. No third-party scripts keeps
the "no pixels watching your visitors" position.

**Consequences:** No pixels, GA or session-replay scripts. A new event keeps 2
properties or fewer unless the client has Web Analytics Plus. `@vercel/analytics`
stays on 1.6.1 (0002). Journey table changes go through `insights-db`. The
privacy policy's 13-month promise depends on the cron and `CRON_SECRET` in Vercel.
