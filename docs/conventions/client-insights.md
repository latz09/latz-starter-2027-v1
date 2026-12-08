# Client Insights tracking (Phase 1)

Moved from `CLAUDE.md` in 1.8.0 (B0). Read it before touching `components/analytics/`, `utils/insights/`, `pages/api/insights/` or any tracking.

Decision 0025, spec `docs/specs/07-client-insights-spec.md`. First-party, no
cookies, nothing third-party. Everything fails silently: a broken piece never
breaks a page or the form.

- **Capture:** `components/analytics/InsightsCapture.js`, mounted in
  `SiteShell`. Both 404s record `not_found`, not a page view: the root
  `app/not-found.js` (unmatched URLs) passes `notFound`, and
  `app/(site)/not-found.js` (`notFound()` in a page, no second shell) is found
  by the `data-insights-not-found` marker in the shared
  `components/layout/NotFoundContent.js`. Edit the 404 copy there.
  All browser storage goes through `utils/insights/browserStore.js`.
- **Events** (`utils/insights/track.js`, Vercel + journey). **Vercel Pro allows
  2 properties per event**: never add a third without checking the plan.
  `cta_click {label, location}` (every `ButtonLink` and navbar link),
  `phone_click`/`email_click {location}` (any `tel:`/`mailto:`, one delegated
  listener: no per-link code; `PhoneButton` is a plain `<a>` for this reason),
  `form_start {form, page}`, `not_found {path,
  from}`, `lead_submitted {source, campaign}` (server, contact route).
- **Location** of a click: `data-track-location="..."` on the link or any wrapper wins
  (`PhoneButton`'s `location` prop writes it),
  else the nearest `<Section id>`, else footer, then header/nav. `ButtonLink`'s `event`
  prop overrides it. Don't bring back the old `CTA Click - ...` events.
- **Journeys:** batched to `pages/api/insights/collect.js` and into the
  client's Neon Postgres (`DATABASE_URL`, tables from `npm run insights-db`).
  Never into Sanity (document cap). Under DNT/GPC no journey is sent, and the
  form sends neither `journey` nor `sessionId` (first/last touch only).
- **Sessions:** one visit per tab, and a new one in the same tab when a new
  campaign arrives (UTMs, click ID or external referrer different from the last
  touch) or after 30 minutes without a page view (`beginPageView` in
  `browserStore.js`). The same path is never recorded twice in a row.
- **Ignored referrers** never start a session or replace the last touch: the
  site's own hostnames (`NEXT_PUBLIC_SITE_URL` + Vercel URL variables, passed in
  by `next.config.mjs`), this project's `*.vercel.app` URLs, localhost, and
  `data/config/insights.js` `ignoredReferrers` (starts with `calendly.com` and,
  from new-client, the client's own preview host `<slug>.latzwebdesign.com`).
  When a client uses a booking or payment provider that sends visitors back,
  add its domain there.
- **`DATABASE_URL` comes from Neon's Vercel integration.** Never put an empty
  `DATABASE_URL=` line in `.env.example`/`.env.local` or in Vercel (it blocks the
  integration), and never `vercel env pull` into `.env.local` (it overwrites
  it): copy the one value by hand, or pull into `.env.neon`. Full steps:
  `docs/specs/09-client-setup-runbook.md`.
- **Retention:** `vercel.json` runs `/api/insights/cleanup` monthly
  (`CRON_SECRET`, Bearer header), deleting journeys older than 13 months. The
  privacy policy promises this: keep the cron and the policy wording in step.
  Vercel Cron Jobs are legacy but supported; moving to Schedules (beta) is
  planned, not done: leave `vercel.json` as is.
- A booking embed counts as a conversion with
  `trackInsight('booking', { location }, { type: 'lead', label: 'booking' })`
  from its "booked" callback.
