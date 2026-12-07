# 0023. The API routes stay in `pages/api`

**Status:** Accepted (starter 1.7.0). Supersedes 0015.

**Decision:** The site's four API routes are Pages Router routes, next to the App
Router site:
- `pages/api/submitContactForm.js`: the contact form
- `pages/api/formToken.js`: the spam guard's timer token
- `pages/api/insights/collect.js`: journey batches into Neon
- `pages/api/insights/cleanup.js`: the monthly cron

Draft mode's routes are App Router (`app/api/draft-mode/`). A move to App Router
route handlers is possible later.

**The contact route's field contract:**
- `phone` and `submittedAt`, everywhere (config, route, schema, emails)
- the `emailLogo` override from `seoSettings`, falling back to
  `contactConfig.branding` when `seoSettings` can't be read
- the lead saved with `_id: leads.<uuid>` (0019), `status: 'new'`, and the
  cleaned attribution: `firstTouch`, `lastTouch`, `journey`, `submittedFrom`,
  `sessionId`
- the spam-guard answers (0024), including `retry: true` for a token that is too
  old or too new
- a 500 with the "contact us directly" message only when both the email and the
  save failed

**Why:** They work, the contract above is spread across the form, the schema and
the emails, and moving them is churn with no user-visible gain.

**Consequences:** Don't move or duplicate a route as part of unrelated work. A
move is its own change with a new record that supersedes this one, and the
form's fetch URLs, `contactConfig`, `vercel.json` (the cron path) and the email
templates move with it.
