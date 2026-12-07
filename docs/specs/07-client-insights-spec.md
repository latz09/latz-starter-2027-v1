# 07: Client Insights (analytics + marketing dashboard) spec

**Latz Web Design, Claude Code project**
**Written:** Dec 2, 2026 (analytics planning chat). **Updated:** Dec 3, 2026 (journeys for all visitors, lead path, manual ad spend, paid-tier and ads notes; journeys in per-client Neon Postgres, not Sanity; basic drop-off pages free; insight flags; demo mode; Phase 1 built, tested and merged as starter 1.6.1). **Updated:** Dec 4, 2026: the starter 1.7.0 fixes folded into "Phase 1 as built" (private lead IDs, DNT/GPC form payload, early batch send, 404 touch, footer location, launch check).
**Status:** **Phase 1 done** (starter 1.6.1 on main, Dec 3, 2026; fixes in **starter 1.7.0**, Dec 4). **Phase 2a is next** (dashboard design on demo data). Phases 2b-6 planned, not started.

A copy of this spec lives in the starter at `docs/specs/07-client-insights-spec.md`. Where the code differs from this doc, the code and decision record 0025 (which supersedes 0018) win. Update the starter copy, then Jordan sends it to the Project chat, which updates the Project copy.

Read docs 01 to 06 first (Project chats). In the starter repo, CLAUDE.md covers the conventions instead. Where this touches existing conventions (`.js` only, exact pins, scripts-first, decisions in `docs/decisions/`), those conventions win.

---

## What this is

A dashboard inside each client's Studio that shows **traffic, how people find the site, how they move through it, real leads with where each lead came from, and flagged opportunities to improve**. Free tier for every new client. Paid tier (alerts, AI monthly report, full insight flags, campaign tools) run by Jordan as an ongoing service.

Goal: recurring revenue and upsell fuel without breaking "no monthly fees, you own it forever". The site and the free dashboard are theirs. The paid part is a service Jordan runs on his own servers.

**Scope:** new clients on the v1.7.0+ starter only. No backfill of older clients.

---

## Decisions so far

1. **Data sources: Vercel Web Analytics + Google Search Console + Sanity leads + our own journey data.** No Google Analytics (overlaps Vercel, sets cookies, needs a consent banner). Vercel has a public Web Analytics API (page views, visitors, custom events; same numbers as the Vercel dashboard). Vercel only gives totals, never one visitor's path, so journeys come from our own collector (decision 8).
2. **Every client has their own Vercel team** (Pro at launch; development runs on Jordan's Hobby). Each site reads only its own data with its own env vars (same pattern as Resend: one Resend account per client, decision 0027).
3. **Lives in the Studio** as an "Insights" tool tab at `/latz-studio`, not a separate `/analytics` page. Login already handled by Sanity; leads are in the same project.
4. **All tokens server-side.** The Studio tool calls a same-site API route; the route checks the user's Sanity token is a member of the project, then fetches. Nothing secret reaches the browser.
5. **Built as a private package** (`@latz/insights`: Studio tool, API handlers, tracking component), installed by the starter. Improving the dashboard = version bump, not hand-copying into every repo. (Phase 1 lives directly in the starter; moves into the package in Phase 4.)
6. **Gating lives with Jordan, not on the client's site.** An env flag on a site the client owns can be flipped. Free features run on the site; paid features run on Jordan's server (the Latz Portal), which also answers "what is this site licensed for?".
   - **Same dashboard for paid.** No second login or second app. The Insights tab asks the Portal for the license (e.g. `{ alerts: true, aiSummary: true, reports: false }`); licensed features render and work, unlicensed ones show as locked cards with an Upgrade button (built-in upsell).
   - Paid features need things a site can't do alone (scheduled jobs, Claude API, PDF generation, email), so the Portal does the work and either sends it (emails) or returns results for the Studio tab to display.
   - **If a client cancels:** free dashboard keeps working, site and leads untouched. Only the service stops.
7. **Phase 1 ships first, before the dashboard exists.** Attribution and journeys only count from the day they start being captured.
8. **Journeys for every visitor, not just leads.** Seeing where non-converters went and where they left is as important as lead paths. Our own first-party, cookieless collector. No third-party analytics scripts (PostHog, Hotjar, pixels): keeps the "no pixels watching your visitors" position and avoids the pixel/wiretap lawsuit risk.
9. **Ad spend is entered manually first.** A simple "Ad spend" document in Sanity (month, channel, amount) gives cost per lead and return on ad spend without any ad platform API approval. Pulling spend from the Google Ads / Meta APIs stays in Phase 6.
10. **Ads attribution = UTM links + click IDs.** Every ad uses tagged URLs (`utm_source`, `utm_medium`, `utm_campaign`); Phase 1 also captures `gclid` / `fbclid`. Give clients a one-page "how to tag your ads" sheet. Sending leads back to Google/Meta (offline conversion import, Meta Conversions API) is not planned: it ships lead data to third parties. Never for health-related clients (e.g. PN Nexus) without a lawyer's sign-off.
11. **Journeys are not stored in Sanity.** Sanity keeps leads (with their own path), ad spend and settings. Reasons: the Free plan document cap (10,000, drafts included, no overage: at the cap the client can't edit their site), no GROUP BY in GROQ, and noise/quota in the client's CMS.
12. **Journey store: per-client Neon Postgres**, added through the Vercel Marketplace in the client's own Vercel team. Client owns their data. Added at launch, after the project moves to the client's Pro team (runbook `09-client-setup-runbook.md` step **B2**); no Neon during development. See "Journey store cost".
13. **Basic drop-off pages are free.** Free tier: top exit pages for multi-page visits that didn't convert, and each lead's path.
14. **Insight flags, not just a form-placement check.** A rules engine turns the data into specific, evidence-backed recommendations, each tied to work Jordan can sell. See "Insight flags".
15. **Demo mode, and the dashboard is designed on demo data first.** Full, realistic dummy data with a Free / Growth / Growth Pro switch, for design and sales demos. See "Demo mode".
16. **Sessions follow analytics conventions** (decided in the 1.6.1 fix round): a new campaign arrival (UTMs, click ID, or a new external referrer) in an open tab starts a new session, and so does 30 minutes of inactivity. Booking/payment round trips and the site's own hostnames are ignored referrers (`data/config/insights.js`, starts with `calendly.com`).

## Still to decide

- Exact free vs paid split (draft below) and pricing.
- Whether the Portal rebuild hosts the paid tier and licensing (likely yes).
- Monthly emailed summary: free (retention) or paid.
- Who pays the Neon bill if a client outgrows the free plan (it bills to the client's Vercel team). Likely: free plan for everyone, and a busy site moving to Launch is a line in the proposal.
- How many insight flags the free tier shows (draft: top 1 in full, the rest as locked cards with a count).
- Where the public sales demo lives (a demo Studio on a Latz-owned demo site, or a section of latzwebdesign.com). `insights-test` can serve as the design sandbox meanwhile.
- **Journey retention:** 13 months is in the privacy policy and enforced by the monthly cleanup. Monthly rollups for longer history: Phase 2b.
- Vercel token scope for the Web Analytics API: read-only or analytics-only if Vercel offers it; otherwise shortest workable expiry.
- Vercel Cron Jobs → Schedules: Cron Jobs are legacy but work; move when Schedules leaves beta (see `claude/08-starter-1.6.1-fixes.md` #14).

---

## Phase 1 as built (starter 1.6.1, fixes in 1.7.0)

Built Dec 3, 2026 (1.6.0 `4d59f6e`, fix round 1.6.1 `1098463`, merged to main `dde0564`). Fixed in 1.7.0 (Dec 4, branch `release/1.7.0`, pass 1 `6745a40`) from the 1.6.2 pre-client audit (`docs/specs/10-starter-1.6.3-fixes.md`). Decision records **0025** (tracking, supersedes 0018), **0024** (spam guard, supersedes 0017) and **0019** (private lead IDs) in the starter. Tested end to end on the throwaway client `insights-test` (Sanity `uc6k86dy`, Vercel Hobby, Neon Free), locally and in production. Setup steps: `claude/09-client-setup-runbook.md` (also `docs/specs/` and START-HERE / HANDBOOK in the starter).

**Browser (`components/analytics/InsightsCapture.js`, mounted in `components/layout/SiteShell.js` so the 404 page is covered; storage in `utils/insights/browserStore.js`):**
- First touch (localStorage, 90 days), last touch (sessionStorage), session path (cap 30), session ID (sessionStorage only, `crypto.randomUUID`). No cookies, every storage call in try/catch.
- New session on a new campaign arrival or after 30 minutes idle; ignored referrers: site's own hostnames (from `NEXT_PUBLIC_SITE_URL` and Vercel's URL variables, read at build time), the project's `*.vercel.app` URLs, localhost, and `data/config/insights.js` (starts with `calendly.com` and, written by `new-client` from 1.7.0 Pass 1b, the client's own dev preview host `<slug>.latzwebdesign.com`, so a click-through from the old preview after launch isn't a new source). The dev preview runs on that subdomain, never vercel.app (decision 0021).
- Page events deduped: the same path twice in a row without a real navigation (reload, remount, Strict Mode) is one page view.
- Events buffered in sessionStorage (cap 100, each with its own UUID) and sent in batches with `sendBeacon` on page hidden / pagehide / form submit; sent early once 25 events are buffered (1.7.0), so a batch stays under the collector's 16 kb limit.
- DNT / Global Privacy Control: no journey events, and the form sends neither `journey` nor `sessionId` (1.7.0, matching the privacy policy). The lead still gets first/last touch, but no journey line.
- One delegated click listener: `tel:` → `phone_click`, `mailto:` → `email_click`. `ButtonLink` and navbar CTAs → `cta_click`. Call buttons are the starter's `PhoneButton` (1.7.2): a plain `<a href="tel:">`, not a `ButtonLink`, so a click is one `phone_click` and no `cta_click`; its `location` prop is written as `data-track-location` on the link. First focus in a form → `form_start`. Either 404 → `not_found` (the root 404 for unmatched URLs passes `notFound`; `notFound()` inside a page renders `app/(site)/not-found.js`, found by the `data-insights-not-found` marker in `NotFoundContent`, 1.7.2); a 404 landing still captures its UTMs and click ID (`captureTouch`, 1.7.0). Location from `data-track-location` (on the link or any wrapper), then the nearest `section[id]`, then footer, then header/nav (footer checked first since 1.7.0), then page.
- The `lead` journey event is only recorded when the server confirms a saved lead (`result.data._id`), so blocked or failed submits never count as conversions.

**Vercel custom events (Pro: 2 properties max):**

| Event | Properties |
|---|---|
| `lead_submitted` (server-side, after save) | `source`, `campaign` |
| `cta_click` | `label`, `location` |
| `phone_click` / `email_click` | `location` |
| `form_start` | `form`, `page` |
| `not_found` | `path`, `from` |

Custom events only show in the Vercel dashboard on Pro (test project was Hobby: verified via dev console and in Neon). Confirm in Vercel → Analytics → Events on the first real Pro client. `lead_submitted` 401s on protected preview deployments (harmless).

**Lead (`sanity/schemaTypes/contactForm.js`):** created only by the contact API, with a private path ID `leads.<uuid>` (1.7.0, decision 0019): not readable without a token even in the public dataset. Studio has no Create or Duplicate for leads (`sanity/leads.js`); edit, publish and delete still work. `npm run check -- --launch` blocks if any lead is publicly readable or has a root ID. Groups Lead (submitted fields), Status (`status` New/Contacted/Won/Lost, set to `new` by the API; `value`; `notes`), Source (read-only: `firstTouch`, `lastTouch`, `submittedFrom`, `journey` shown by `sanity/components/JourneyLine.js`, hidden `sessionId`). Attribution is cleaned server-side by `utils/insights/cleanAttribution.js` (whitelisted keys, length caps, referrer query stripped). See `reference/contact-form-system.md`, "Lead tracking and status".

**Journey store (per-client Neon, `@neondatabase/serverless` 1.2.2):**
- `npm run insights-db` creates `sessions` (id, started_at, source, medium, device, converted, exit_path, page_count, duration; counters default 0) and `events` (event_id UUID unique, session_id, seq, type, path, label, at) + indexes.
- `pages/api/insights/collect.js`: POST, ≤ 16 kb, validates batches, bot filter (UA, JS-only signals, burst limit on a hashed IP that's never stored), upserts sessions (COALESCE source/medium/device, add counts, converted OR), inserts events `ON CONFLICT (event_id) DO NOTHING`. Always 204, fails silently.
- `markConverted(sessionId)` is an upsert, so it works whether the lead or the last batch arrives first.
- `pages/api/insights/cleanup.js` + `vercel.json` cron (monthly, 1st at 04:00 UTC), `CRON_SECRET` bearer check: deletes sessions and events older than 13 months.

**Spam guard changes (1.6.1):** honeypot name is random per client (`f_` + 6 chars, written by `new-client`), label "Leave this field empty", `inert`, password-manager ignore attributes. Chrome autofill was filling the old `company_website` field and silently dropping real leads. **1.7.0** (decision 0024): weak signals (one-word name, blank message, first select options) add at most 1 together, so they never block alone; `[form-guard]` lines no longer log IP or user agent; a token that is too old or too new gets `retry: true` and the form retries once with a fresh token.

**Studio changes (1.6.1):** `formFieldSuspense()` plugin (must stay first in `plugins`) wraps fields in Suspense (Sanity's built-in comments plugin loads lazily and can't be turned off). `StudioGate` shows a friendly message when site data is blocked.

**Checks:** `npm run check` verifies the mount, attribution saving, `cta_click`, the cron, `DATABASE_URL` / `CRON_SECRET`, connects to the journey store (table names + session count, never secrets), the honeypot (autofill-safe, unique, inert), and `NEXT_PUBLIC_SITE_URL`. During development (no Neon yet) the `DATABASE_URL` / journey-store lines are warnings. **1.7.0:** `npm run check -- --launch` (runbook B4) turns every launch item into a blocker, journey store included, and adds the www site URL, `CLIENT_EMAIL`, the verified sending domain, private leads, the privacy date and the SEO cache.

**Privacy policy:** rewritten (cookieless analytics, attribution stored in the browser and saved with submissions, pages and clicks within a visit, no cookies, no IP stored, not linked across visits, not shared, 13-month retention, DNT/GPC honored). Effective date is per client.

**Not in Phase 1:** booking-embed conversions (the handbook says to call the `track.js` wrapper with `booking` from the embed callback), real-route path checking (shape-based for now; Phase 4), monthly rollups (Phase 2b).

---

## Demo mode

**Purpose:** design the dashboard with every card full, see exactly what each tier looks like, and show prospects a live dashboard during sales calls.

**How it works:**
- **Adapters:** the dashboard never calls Vercel, Search Console, Sanity, Neon or the Portal directly. Each source has an adapter with one interface (`getTraffic(range)`, `getLeads(range)`, `getJourneys(range)`, `getSearch(range)`, `getAdSpend(range)`, `getLicense()`, `getFlags(range)`). Real adapters come in Phase 2b-4; demo adapters come first.
- **Demo data generator** (`@latz/insights/demo/`): a script that generates a full dataset from a seed, so the same seed always gives the same numbers. Nothing is written to Sanity or Neon: demo data is served from memory or a JSON file.
- **Switches:** `INSIGHTS_MODE=demo` turns on demo adapters. In demo mode a small toolbar in the Insights tab switches:
  - **Tier:** Free / Growth / Growth Pro (fake license, locked cards included).
  - **Business profile:** e.g. contractor, restaurant, professional service (PN Nexus-style, ad-heavy).
  - **Scenario:** healthy site; ad-heavy site (Facebook 80%); brand-new site (5 days of data, "not enough data yet" states); quiet month (no leads in 10 days).
  - **Date range** like the real dashboard.
- **Safety:** demo mode refuses to turn on in production unless the Vercel project is on an allowlist of demo projects (`INSIGHTS_DEMO_ALLOWED`). A client site can never show fake numbers. Demo mode shows a "Demo data" badge.

**What the generated data must do:**
- **Hang together:** visitors ≥ sessions; leads match converting sessions; per-source numbers add up to totals; conversion rates computed, not typed; last year follows a seasonal curve.
- **Match the real data shapes:** the same session/event/lead fields and event names as Phase 1 as built (above), so real adapters are a drop-in swap.
- **Cover everything:** 13+ months of history, every source type (Google organic, Facebook paid, Instagram, direct, referral, email campaign), mobile/desktop, Search Console queries at all positions, ad spend by channel, leads in every status with values, phone/email/CTA clicks, form starts, 404s.
- **Trigger every insight flag at least once** in the healthy and ad-heavy scenarios, and none in the brand-new scenario.
- **Include the paid outputs:** a sample monthly AI report, sample alerts, a sample PDF report.
- **Look real:** realistic page names per profile, believable but clearly fake lead names and messages.

**Also used for:** automated tests of the rules engine and screenshots for the sales page / proposals.

---

## Journey store cost

Checked Dec 3, 2026 (Neon pricing changes; recheck yearly).

- **Neon Free:** $0, no credit card. Per project: 1 GB storage, 100 CU-hours of compute a month, scales to zero after 5 minutes idle. Free plan never bills overage: past 1 GB, writes that grow storage fail until space is freed.
- **Neon Launch (if outgrown):** usage-based, no minimum. About $0.106 per CU-hour and $0.35 per GB-month.

**Storage is a non-issue.** A PN Nexus-sized site (~3,200 visitors/month) is roughly 5-10 MB a month, under 150 MB for 13 months. A new Neon project shows ~32 MB of its own baseline.

**Compute is the limit.** Billed while awake, awake 5 minutes after each write. Browser batching (1-2 writes per visit) keeps typical small sites free. Worst case on Launch, awake 24/7 at 0.25 CU: about $19/month. The collector fails silently if the database is asleep, over quota or down.

**Measured:** `insights-test` used 0.08 CU-hours on setup day. Check after a full day of traffic (Neon → Monitoring) and on the first real client.

---

## Insight flags

The dashboard and monthly report don't just show numbers; they flag specific things to fix or build, with the data behind each one. This is where upsells come from.

**How it works:**
- **Rules in code** (`@latz/insights/rules/`), one file per rule: the data condition, a minimum sample size, the evidence it shows, a suggested fix, and the type of work it points to (new page, landing page, CTA/copy change, form change, SEO content, ad budget, follow-up habit).
- Deterministic and testable. Every number in a flag is computed in code. Rules read through the same adapters as the dashboard, so they run on demo data too.
- **Minimum sample sizes on every rule** (e.g. at least 50 sessions on a page, 10 leads from a source). A flag says how much data it's based on.
- Ranked by likely impact (traffic affected × size of the gap).
- **Claude's only job** (paid tier) is to write the plain-English explanation and the monthly report around the flags, and to connect related flags. It never invents a number or a flag.
- Each flag can be marked Done / Not now / Dismissed in Studio. "Done" flags get a before/after comparison later.

**Starting rule set:**

| Flag | Fires when | Suggested work | Data |
|---|---|---|---|
| Form candidate | A page shows up in many multi-page non-converting visits but rarely leads to the contact page | Add an inline form or CTA there | Journeys |
| Dead-end page | High exit rate after 2+ pages and almost no CTA clicks on it | Add a clear next step | Journeys + clicks |
| Ignored CTA | A primary CTA on a busy page gets clicked far less than CTAs elsewhere | Rework copy, design or placement | Clicks + page views |
| Pricing leak | Many pricing page visits, few next steps | Sell value before price, add proof, FAQ | Journeys |
| Ad landing mismatch | Paid traffic leaves after one page much more than other sources | Dedicated landing page for that campaign | Journeys + attribution |
| Mobile gap | Mobile converts noticeably worse than desktop | Mobile fixes: form length, tap targets, speed | Journeys + leads |
| Form abandonment | Many `form_start` without a submit | Shorter form, fewer required fields | `form_start` |
| Trust path | Converting visits often pass through reviews/team/about pages | Put reviews and team proof earlier | Journeys |
| Back-and-forth | Visitors bounce between the same two pages | Missing info: add a comparison or FAQ | Journeys |
| Broken links | Visits hitting 404s, by page they came from | Fix links, add redirects | `not_found` |
| Search opportunity | Queries at positions 8-20 with high impressions | Improve the page or write new content | Search Console |
| Missing page | Queries with impressions but no page about that topic or town | New service or service-area page | Search Console |
| Fading page | Page losing clicks/impressions vs last period or last year | Refresh the content | Search Console |
| Source quality | A source's leads are rarely Won, or Won with low value | Shift ad budget or targeting | Lead status/value |
| Cost per lead rising | Cost per lead up month over month for a channel | Review campaign / landing page | Ad spend + leads |
| Click-to-call demand | Phone clicks high on mobile vs form leads | Sticky call button, call tracking | Clicks |
| Slow follow-up | Leads left in New for more than X days | Reminder to follow up | Lead status |
| Seasonal heads-up | Same month last year had a spike | Plan the campaign or content ahead | 12+ months |

New rules are added over time (a package version bump gives every client the new rule).

---

## Phase 2: dashboard

### 2a. Design on demo data (next)

- Sanity Studio tool "Insights", built entirely against the adapter interface (see "Demo mode").
- Demo data generator, demo adapters, demo toolbar (tier / profile / scenario / date range), production safety check.
- Design every view in all three tiers: overview, traffic, sources, pages, journeys, leads, ad spend, Search Console, insight flags, locked cards with Upgrade, alerts, sample monthly report, sample PDF. Plus empty, loading, error and "not enough data yet" states, and narrow Studio widths.
- Use the frontend-design and dataviz skills; client Studio branding (`sanity/branding.js`) where it applies, Latz branding for the Insights chrome and upgrade cards.
- Rules engine v1 runs on demo data.
- Sandbox: `insights-test`.
- **Done when:** Jordan signs off on the design in all three tiers and all scenarios.

### 2b. Real data (2-3 weeks)

- API route on the site, auth check against Sanity (user token → confirm project membership).
- Real adapters: Vercel Web Analytics API; Sanity leads; Neon journeys (drop-off pages free, full paths paid); ad spend documents.
- Conversion rate by page; period comparison (last period, same period last year); monthly rollups.
- Insight flags on real data: free shows the top flag; the rest locked with a count.
- License adapter stays demo until the Portal license endpoint exists (Phase 5).

## Phase 3: Search Console (~1 week)

- One Google service account for all clients; key in each site's env. Jordan adds its email as a user on each Search Console property (manual).
- Real Search Console adapter: queries, impressions, clicks, position, CTR, trends ("last 28 days", 2-3 days behind).
- Search flags: search opportunity, missing page, fading page.

## Phase 4: package + setup (~1 week)

- Move everything into `@latz/insights` (private package).
- `/insights-setup` skill + script: install, schema fields, Neon + tables + env vars, register with the Portal, the manual Search Console step.
- Real-route path checking in the collector.
- "How to tag your ads" one-pager for clients.
- Pilot on one real client.

## Phase 5: paid tier on the Portal (3-4 weeks)

- License endpoint; locked cards with Upgrade for the rest.
- Scheduled jobs: alerts (traffic drop, lead spike, no submissions in 10 days, new high-impact flag), monthly AI report email (Claude API + Resend), PDF/shareable report.
- **Monthly report = the PN Nexus report, automated** (reference: Jordan's Feb 2026 PN Nexus report): all numbers computed in code, Claude writes only the words; journeys from real data, estimates labeled; recommendations from the insight flags; Done flags get a before/after section.
- Campaign link builder with QR codes. Chart annotations. Dashboard-only Studio role for a client's marketer.

## Phase 6: later

Google Business Profile, ad spend pulled from Google Ads (Basic API access via Jordan's manager account) and Meta (app review), call tracking (CallRail), Core Web Vitals, scroll depth. Each new source gets a demo adapter alongside the real one.

---

## Draft tiers and pricing (to decide)

| Tier | Includes | Draft price |
|---|---|---|
| **Insights** (free, every new client) | Traffic, leads with source and path, lead status, drop-off pages, top insight flag, manual ad spend / cost per lead, Search Console basics, period comparison | $0 |
| **Growth** | Alerts, monthly AI report (PN Nexus style), all insight flags, full journey analysis, PDF/shareable reports, keyword opportunities, campaign link builder + QR | $49-79/mo |
| **Growth Pro** | Everything in Growth + monthly 30-min review call + up to 2 hrs/mo of optimization updates (work from the flags) | $149-199/mo |

Running cost per client: a few dollars a month at most. Growth is almost pure margin; Growth Pro is mostly Jordan's time.

Related: the review-request tool (TapSendReview) is a separate possible add-on (~$75/mo floated), not part of this spec.
