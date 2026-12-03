# 0018. Client Insights tracking is first-party and cookieless

**Status:** Accepted (starter 1.6.0)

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

**Why:** Attribution only counts from the day it starts. Sanity's document cap
(10k on Free, no overage) would be hit by one document per visit, and GROQ can't
aggregate. Batching keeps Neon on its free plan. No third-party scripts keeps
the "no pixels watching your visitors" position.

**Consequences:** No pixels, GA or session-replay scripts. A new event keeps 2
properties or fewer unless the client has Web Analytics Plus. `@vercel/analytics`
stays on 1.6.1 (0002). Journey table changes go through `insights-db`. The
privacy policy's 13-month promise depends on the cron and `CRON_SECRET` in Vercel.
