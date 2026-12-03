# 07: Client Insights (analytics + marketing dashboard) spec

**Latz Web Design, Claude Code project**
**Written:** Dec 2, 2026 (analytics planning chat). **Updated:** Dec 3, 2026 (journeys for all visitors, lead path, manual ad spend, paid-tier and ads notes; journeys in per-client Neon Postgres, not Sanity; basic drop-off pages free; insight flags; demo mode and design-first dashboard).
**Status:** Spec. Phase 1 is next (starter release). Phases 2-6 are planned, not started.

Read docs 01 to 06 first. This doc adds a new feature to the starter; where it touches existing conventions (`.js` only, exact pins, scripts-first, decisions in `docs/decisions/`), those conventions win.

---

## What this is

A dashboard inside each client's Studio that shows **traffic, how people find the site, how they move through it, real leads with where each lead came from, and flagged opportunities to improve**. Free tier for every new client. Paid tier (alerts, AI monthly report, full insight flags, campaign tools) run by Jordan as an ongoing service.

Goal: recurring revenue and upsell fuel without breaking "no monthly fees, you own it forever". The site and the free dashboard are theirs. The paid part is a service Jordan runs on his own servers.

**Scope:** new clients on the v1.4+ starter only. No backfill of older clients.

---

## Decisions so far

1. **Data sources: Vercel Web Analytics + Google Search Console + Sanity leads + our own journey data.** No Google Analytics (overlaps Vercel, sets cookies, needs a consent banner). Vercel has a public Web Analytics API (page views, visitors, custom events; same numbers as the Vercel dashboard). Vercel only gives totals, never one visitor's path, so journeys come from our own collector (decision 8).
2. **Every client has their own Vercel team.** Each site reads only its own data with its own env vars (same pattern as Resend).
3. **Lives in the Studio** as an "Insights" tool tab at `/latz-studio`, not a separate `/analytics` page. Login already handled by Sanity; leads are in the same project.
4. **All tokens server-side.** The Studio tool calls a same-site API route; the route checks the user's Sanity token is a member of the project, then fetches. Nothing secret reaches the browser.
5. **Built as a private package** (`@latz/insights`: Studio tool, API handlers, tracking component), installed by the starter. Improving the dashboard = version bump, not hand-copying into every repo.
6. **Gating lives with Jordan, not on the client's site.** An env flag on a site the client owns can be flipped. Free features run on the site; paid features run on Jordan's server (the Latz Portal), which also answers "what is this site licensed for?".
   - **Same dashboard for paid.** No second login or second app. The Insights tab asks the Portal for the license (e.g. `{ alerts: true, aiSummary: true, reports: false }`); licensed features render and work, unlicensed ones show as locked cards with an Upgrade button (built-in upsell).
   - Paid features need things a site can't do alone (scheduled jobs, Claude API, PDF generation, email), so the Portal does the work and either sends it (emails) or returns results for the Studio tab to display.
   - **If a client cancels:** free dashboard keeps working, site and leads untouched. Only the service stops.
7. **Phase 1 ships first, before the dashboard exists.** Attribution and journeys only count from the day they start being captured.
8. **Journeys for every visitor, not just leads.** Jordan (Dec 3): seeing where non-converters went and where they left is as important as lead paths. Built as our own first-party, cookieless collector (Phase 1, step 5). No third-party analytics scripts (PostHog, Hotjar, pixels): keeps the "no pixels watching your visitors" position and avoids the pixel/wiretap lawsuit risk.
9. **Ad spend is entered manually first.** A simple "Ad spend" document in Sanity (month, channel, amount) gives cost per lead and return on ad spend without any ad platform API approval. Pulling spend from the Google Ads / Meta APIs stays in Phase 6.
10. **Ads attribution = UTM links + click IDs.** Every ad uses tagged URLs (`utm_source`, `utm_medium`, `utm_campaign`); Phase 1 also captures `gclid` / `fbclid`. Give clients a one-page "how to tag your ads" sheet. Sending leads back to Google/Meta (offline conversion import, Meta Conversions API) is not planned: it ships lead data to third parties. Never for health-related clients (e.g. PN Nexus) without a lawyer's sign-off.
11. **Journeys are not stored in Sanity.** (Jordan asked, Dec 3.) Sanity keeps what it's good at: leads (with their own path, Phase 1 step 3), ad spend, and settings. Reasons:
    - **Document cap.** The Sanity Free plan is capped at 10,000 documents (Growth: 25k-50k), drafts included, with no overage on Free or Growth: at the cap, nobody can create new documents or drafts. One document per visit is ~3,000+/month for a PN Nexus-sized site, so the cap would be hit within months and **the client could no longer edit their own site**.
    - **No aggregation.** GROQ can filter and count but has no GROUP BY. Postgres does "top exit pages" in one query.
    - **Noise in the client's CMS** and API request quota used by tracking instead of the site.
12. **Journey store: per-client Neon Postgres** (Jordan, Dec 3, option A). Added through the Vercel Marketplace in the client's own Vercel team; Vercel injects the connection env vars. Client owns their data. One extra setup step per client, scripted in `/insights-setup`. See "Journey store cost" below.
13. **Basic drop-off pages are free** (Jordan, Dec 3). Free tier: top exit pages for multi-page visits that didn't convert, and each lead's path.
14. **Insight flags, not just a form-placement check** (Jordan, Dec 3: "put a form here" was one example; the goal is to flag any improvement the data supports). A rules engine turns the data into specific, evidence-backed recommendations, each tied to work Jordan can sell. See "Insight flags" below.
15. **Demo mode, and the dashboard is designed on demo data first** (Jordan, Dec 3). Full, realistic dummy data for every part of the dashboard, with a switch between Free, Growth and Growth Pro, so Jordan can design it properly and use it as a sales demo. The dashboard reads all data through adapters; demo mode swaps every adapter for generated data. Design and UI are finished on demo data before any real API is wired up. See "Demo mode" below.

## Still to decide

- Exact free vs paid split (draft below) and pricing.
- Whether the Portal rebuild hosts the paid tier and licensing (likely yes).
- Monthly emailed summary: free (retention) or paid.
- Who pays the Neon bill if a client outgrows the free plan (it bills to the Vercel team it's installed on, i.e. the client's). Likely: free plan for everyone, and a busy site moving to Launch is a line in the proposal.
- How many insight flags the free tier shows (draft: top 1 in full, the rest as locked cards with a count).
- Where the public sales demo lives (e.g. a demo Studio on a Latz-owned demo site, or a section of latzwebdesign.com).
- **Journey retention:** draft 13 months of raw sessions (enables same-month-last-year), then delete; monthly rollups kept.
- Vercel token scope: check whether Vercel offers a read-only or analytics-only token scope; otherwise shortest workable expiry.
- Custom event property limits on Pro: verify before finalizing event names and properties.

---

## Demo mode

**Purpose:** design the dashboard with every card full, see exactly what each tier looks like, and show prospects a live dashboard during sales calls.

**How it works:**
- **Adapters:** the dashboard never calls Vercel, Search Console, Sanity, Neon or the Portal directly. Each source has an adapter with one interface (`getTraffic(range)`, `getLeads(range)`, `getJourneys(range)`, `getSearch(range)`, `getAdSpend(range)`, `getLicense()`, `getFlags(range)`). Real adapters come in Phase 2b-4; demo adapters come first.
- **Demo data generator** (`@latz/insights/demo/`): a script that generates a full dataset from a seed, so the same seed always gives the same numbers. Nothing is written to Sanity or Neon: demo data is served from memory or a JSON file, so it can't touch the document cap or real data.
- **Switches:** `INSIGHTS_MODE=demo` turns on demo adapters. In demo mode a small toolbar in the Insights tab switches:
  - **Tier:** Free / Growth / Growth Pro (fake license, shows exactly what each client sees, locked cards included).
  - **Business profile:** e.g. contractor, restaurant, professional service (PN Nexus-style, ad-heavy), so pages, sources and leads look believable for the prospect in front of you.
  - **Scenario:** healthy site; ad-heavy site (Facebook 80%); brand-new site (5 days of data, "not enough data yet" states); quiet month (no leads in 10 days).
  - **Date range** like the real dashboard.
- **Safety:** demo mode refuses to turn on in production unless the Vercel project is on an allowlist of demo projects (`INSIGHTS_DEMO_ALLOWED`). A client site can never show fake numbers. Demo mode shows a small "Demo data" badge.

**What the generated data must do:**
- **Hang together:** visitors ≥ sessions in journeys; leads match converting sessions; per-source numbers add up to totals; conversion rates computed, not typed; last year's numbers follow a seasonal curve.
- **Cover everything:** 13+ months of history (period and year-over-year comparisons), every source type (Google organic, Facebook paid, Instagram, direct, referral, email campaign), mobile/desktop split, Search Console queries at all positions, ad spend by channel, leads in every status with values, phone/email/CTA clicks, form starts, 404s.
- **Trigger every insight flag at least once** in the healthy and ad-heavy scenarios, and none in the brand-new scenario (tests the minimum sample sizes).
- **Include the paid outputs:** a sample monthly AI report (pre-written for each profile, numbers filled from the generated data), sample alerts, a sample PDF report.
- **Look real:** realistic page names per profile, believable names and messages on leads (clearly fake, e.g. no real people), round-number avoidance.

**Also used for:** automated tests of the rules engine (each rule tested against scenarios that should and shouldn't fire it) and screenshots for the sales page / proposals.

---

## Journey store cost

Checked Dec 3, 2026 (Neon pricing changes; recheck before the pilot).

- **Neon Free:** $0, no credit card. Per project: 1 GB storage, 100 CU-hours of compute a month, scales to zero after 5 minutes idle. Free plan never bills overage: past 1 GB, writes that grow storage fail until space is freed.
- **Neon Launch (if outgrown):** usage-based, no minimum. About $0.106 per CU-hour of compute and $0.35 per GB-month of storage.

**Storage is a non-issue.** A PN Nexus-sized site (~3,200 visitors/month, ~5 events per visit) is roughly 5-10 MB a month, under 150 MB for 13 months of retention. Well inside 1 GB.

**Compute is the limit to design around.** The database is billed while awake, and it stays awake 5 minutes after each write. If every page view wakes it, a site with steady daytime traffic can stay awake most of the day; at the smallest size (0.25 CU) that's up to ~180 CU-hours a month, over the free 100. Worst case on Launch, awake 24/7 at 0.25 CU: about $19/month.

**Design so small sites stay free (built into Phase 1, step 5):**
- **Batch in the browser:** the browser keeps the visit's events in `sessionStorage` and sends them in one request when the page is hidden (`visibilitychange` → hidden, which also fires when a phone user switches apps; `pagehide` as backup), and on form submit. About 1-2 writes per visit instead of one per click.
- Pin compute to the minimum size (0.25 CU) with scale-to-zero on.
- The collector fails silently if the database is asleep, over quota or down. The site and the form never depend on it.
- `npm run report` (or the Phase 2 dashboard) shows Neon usage so a client nearing the free limit is spotted early.

**Expected:** $0 for typical small-business clients. A high-traffic client may need Launch, likely a few dollars to ~$20/month. Confirm with real numbers on the pilot.

---

## Insight flags

The dashboard and monthly report don't just show numbers; they flag specific things to fix or build, with the data behind each one. This is where upsells come from.

**How it works:**
- **Rules in code** (`@latz/insights/rules/`), one file per rule: the data condition, a minimum sample size, the evidence it shows, a suggested fix, and the type of work it points to (new page, landing page, CTA/copy change, form change, SEO content, ad budget, follow-up habit).
- Rules are deterministic and testable. Every number in a flag is computed in code. Rules read through the same adapters as the dashboard, so they run on demo data too.
- **Minimum sample sizes on every rule** (e.g. at least 50 sessions on a page, 10 leads from a source). Small sites have small numbers; no flag fires on noise. A flag says how much data it's based on.
- Flags are ranked by likely impact (traffic affected × size of the gap).
- **Claude's only job** (paid tier) is to write the plain-English explanation and the monthly report around the flags, and to connect related flags into one recommendation. It never invents a number or a flag.
- Each flag can be marked Done / Not now / Dismissed in Studio, so the same thing isn't repeated every month. "Done" flags get a before/after comparison later (proves the value of the work).

**Starting rule set (each needs the data noted):**

| Flag | Fires when | Suggested work | Data |
|---|---|---|---|
| Form candidate | A page shows up in many multi-page non-converting visits but rarely leads to the contact page | Add an inline form or CTA there | Journeys |
| Dead-end page | High exit rate after 2+ pages and almost no CTA clicks on it | Add a clear next step | Journeys + clicks |
| Ignored CTA | A primary CTA on a busy page gets clicked far less than CTAs elsewhere | Rework copy, design or placement | Clicks + page views |
| Pricing leak | Many pricing page visits, few next steps (contact, CTA) | Sell value before price, add proof, FAQ | Journeys |
| Ad landing mismatch | Paid traffic (UTM medium paid/cpc) leaves after one page much more than other sources | Dedicated landing page for that campaign | Journeys + attribution |
| Mobile gap | Mobile converts noticeably worse than desktop | Mobile fixes: form length, tap targets, speed | Journeys + leads |
| Form abandonment | Many `form_start` without a submit | Shorter form, fewer required fields | `form_start` event |
| Trust path | Converting visits often pass through reviews/team/about pages | Put reviews and team proof earlier | Journeys |
| Back-and-forth | Visitors bounce between the same two pages (e.g. services ↔ pricing) | Missing info: add a comparison or FAQ | Journeys |
| Broken links | Visits hitting 404s, by page they came from | Fix links, add redirects | `not_found` event |
| Search opportunity | Queries at positions 8-20 with high impressions | Improve the matching page or write new content | Search Console |
| Missing page | Queries with impressions but no page about that topic or town ("roofing Wausau") | New service or service-area page | Search Console |
| Fading page | Page losing clicks/impressions vs last period or last year | Refresh the content | Search Console |
| Source quality | A source sends leads that are rarely Won, or Won leads with low value | Shift ad budget or targeting | Leads status/value |
| Cost per lead rising | Cost per lead up month over month for a channel | Review campaign / landing page | Ad spend + leads |
| Click-to-call demand | Phone clicks high on mobile vs form leads | Make call button sticky/prominent, track calls | Clicks |
| Slow follow-up | Leads left in New for more than X days | Reminder to follow up (retention, proves you care about their results) | Lead status |
| Seasonal heads-up | Same month last year had a traffic or lead spike | Plan the campaign or content ahead | 12+ months history |

New rules are added over time as patterns show up across clients (a package version bump gives every client the new rule).

---

## Phase 1: tracking, attribution and journeys (starter release)

**Goal:** every new client site, from launch day, records where each lead came from, the path every visitor takes (converting or not), and which actions people take. No dashboard yet. Verify the data lands.

Built in the starter on Jordan's explicit instruction (release build exception, decision 0010). Add a decision record for this feature and update the handbook in the same change.

**Build order:** steps 1-4 first (attribution and lead fields, no new infrastructure), then step 5 (journey collector, needs the database). Steps 1-4 must not wait on step 5.

### 1. Attribution capture (browser)

A small client component in the site layout (`app/(site)/layout.js`), e.g. `components/analytics/AttributionCapture.js`:

- On every page load, read `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`, plus `gclid` / `fbclid` if present, `document.referrer` (external only) and the landing path.
- **First touch:** saved to `localStorage` once, with a timestamp. Expires after 90 days, then the next visit replaces it.
- **Last touch:** saved to `sessionStorage`, replaced whenever a visit arrives with UTMs or an external referrer. (1.6.1: a different campaign in an open tab also starts a new session, and so do 30 minutes without a page view. Referrers from the site itself, its `*.vercel.app` URLs, localhost and `data/config/insights.js` `ignoredReferrers` are ignored. Decision 0018.)
- **Session path:** append each page path (and time) to a list in `sessionStorage`, capped at 30 entries. Works on client-side navigations (App Router: listen to pathname changes, not just full loads).
- No cookies. Wrap every storage read and write in try/catch (storage can be blocked).
- No referrer or UTMs = "direct".

### 2. Contact form sends attribution and path

- The form component (`components/forms/`) adds the first-touch and last-touch objects, the session path, and the page path the form was submitted from to the request body. If the journey collector is on, also the session ID (step 5).
- The contact API route (`pages/api`) validates and saves them on the lead. Never trust the values: string-limit, cap list length, and strip anything unexpected.
- Missing attribution or path never blocks a submission.

### 3. Lead schema additions (`contactForm`)

New fields in a collapsed "Source" group (read-only in Studio):
- `firstTouch` and `lastTouch` objects: `source`, `medium`, `campaign`, `term`, `content`, `clickId`, `referrer`, `landingPage`, `capturedAt`
- `submittedFrom` (page path)
- `journey`: array of `{ path, at }` (pages viewed this session before submitting), shown as a simple `/ → /pricing → /reviews → /contact` line
- `sessionId` (string, links the lead to its journey row; hidden)

New fields in a "Status" group (client-editable):
- `status`: New (default) / Contacted / Won / Lost
- `value`: number, optional (job value, for ROI later)
- `notes`: text, optional

Update the contact form system notes and the CMS guide plan (parking lot) so Status is taught to clients.

### 4. Custom events (Vercel `track()`)

`@vercel/analytics` stays pinned at 1.6.1 (decision: don't bump to 2). Events:

| Event | Where | Properties |
|---|---|---|
| `lead_submitted` | Contact API route, server-side (`@vercel/analytics/server`, verify it works in 1.6.1) after a successful save | `source`, `medium`, `campaign` (last touch) |
| `phone_click` | Any `tel:` link | `location` (header, footer, section name) |
| `email_click` | Any `mailto:` link | `location` |
| `cta_click` | `ButtonLink` when it's a primary CTA | `label`, `location` |
| `form_start` | First focus on any field of a form (once per form per visit) | `form`, `page` |
| `not_found` | The 404 page | `path`, `from` (previous path in the session, if any) |

Prefer one delegated click listener (catches every `tel:`/`mailto:`) over editing every link. Keep property counts within the Pro limit (verify). The same events also go into the journey batch (step 5), so a path can read `/pricing → [cta: Hero – Free Consultation] → /contact`. `form_start` and `not_found` are captured from day one because the form abandonment and broken links flags need history.

If a site uses a booking embed (Calendly etc.), also record its "booked" event as a conversion; /thank-you page counts alone undercount (seen in the PN Nexus report).

### 5. Journey collector (all visitors)

First-party, cookieless. Records every session's path so non-converting visits can be analysed. Stored in the client's Neon Postgres (decision 12), batched to stay on the free plan (see "Journey store cost").

**Browser (same component as step 1):**
- Session ID: random ID in `sessionStorage`, new per visit (a tab session, or a new campaign / 30 idle minutes in the same tab, from 1.6.1). Never stored in `localStorage`, never linked across visits, no fingerprinting.
- Keep the visit's events in a `sessionStorage` buffer: `page` (path, time), `click` (label, location), `form_start`, `not_found`, `lead`. Plus device class (mobile/tablet/desktop from viewport width) and last-touch `source`/`medium` once per visit.
- **Send in batches** with `navigator.sendBeacon` (fallback `fetch` with `keepalive`) to `/api/insights/collect`: when the page becomes hidden (`visibilitychange`), on `pagehide`, and on form submit. Clear what was sent. Include time on the last page.
- Cap the buffer (e.g. 100 events); if it's full, send early.
- Respect Do Not Track / Global Privacy Control: if set, don't send journey events (attribution on a submitted form still works).

**Server (`/api/insights/collect`):**
- Validate shape, cap string lengths and batch size, only accept paths that exist on the site (or match its route patterns, except `not_found`), reject oversized bodies.
- Basic bot filter: drop known bot user agents, sessions with no JS-only signals, and bursts from one IP. Don't store IP or user agent.
- Upsert into Postgres: `sessions` (id, started_at, source, medium, device, converted, exit_path, page_count, duration) and `events` (session_id, type, path, label, at). A visit sent in several batches merges into one session.
- When a lead is saved, mark its session `converted = true` (via the `sessionId` sent with the form).
- Fails silently (logs only) if the database is unreachable or over quota. Never affects the page or the form.

**What this enables (Phase 2 dashboard + insight flags):**
- **Free:** drop-off pages (where sessions with 2+ pages end without converting, ranked by volume); each lead's path.
- **Paid (Growth):** top converting vs non-converting paths, pages viewed before converting, entry → exit by source, and the journey-based insight flags.

### 6. Privacy policy

`/legal` (privacy policy) must mention: Vercel Web Analytics (cookieless); storing campaign and referrer info in the browser to attribute inquiries, and that this info is saved with form submissions; recording pages visited and button clicks within a visit (session-only ID, no cookies, no IP stored, not linked across visits, not shared with third parties); retention period; DNT/GPC honored.

### 7. Checks

- `npm run check`: warn if `AttributionCapture` isn't in the site layout, the contact route doesn't save attribution, or the journey collector env vars are missing.
- `npm run report` unaffected (Neon usage can be added later).

### 8. How to verify the data is there (Jordan, on a throwaway client)

1. Visit `/?utm_source=test&utm_medium=email&utm_campaign=phase1` in a fresh browser, click around (3+ pages, a CTA), start typing in the form, then submit it.
2. In Studio, the lead shows that first touch and last touch, `submittedFrom`, the journey line in order, status New.
3. Open a new private window from a Google search or another site, submit: referrer recorded, no UTMs.
4. Direct visit, submit: "direct".
5. **Non-converter:** new private window, view 3 pages, close the tab without submitting. The journey store has that session with 3 page events, `converted = false`, and the right exit page.
6. The converting session from step 1 is in the journey store with `converted = true`, a `form_start`, and matches the lead's journey.
7. Visit a page that doesn't exist: a `not_found` event with the path.
8. On a phone: view 2 pages, switch to another app. The batch arrives (visibilitychange).
9. Vercel dashboard → Analytics → Events: `lead_submitted`, `phone_click`, `email_click`, `cta_click`, `form_start`, `not_found` show up with properties.
10. Form still submits with storage blocked (Safari private mode, or devtools), with GPC on (no journey events sent), and with the database env var removed (collector fails silently).
11. Neon dashboard: compute hours after a day of test traffic look in line with staying on the free plan.

---

## Phase 2: dashboard (split into design on demo data, then real data)

### 2a. Design on demo data (first)

- Sanity Studio tool "Insights" in `@latz/insights`, built entirely against the adapter interface (see "Demo mode").
- Demo data generator, demo adapters, the demo toolbar (tier / profile / scenario / date range) and the production safety check.
- Design every view in all three tiers: overview, traffic, sources, pages, journeys, leads, ad spend, Search Console, insight flags, locked cards with Upgrade, alerts, sample monthly report, sample PDF. Plus empty, loading, error and "not enough data yet" states, and mobile/narrow Studio widths.
- Use the frontend-design and dataviz skills; follow the client's Studio branding (`sanity/branding.js`) where it applies, Latz branding for the Insights chrome and upgrade cards.
- Rules engine v1 runs on demo data (journeys, events, leads, ad spend rules; Search Console rules on demo Search Console data).
- **Done when:** Jordan signs off on the design in all three tiers and all scenarios.

### 2b. Real data (2-3 weeks)

- API route on the site, auth check against Sanity (user token → confirm project membership).
- Real adapters:
  - Vercel Web Analytics API (team token + project ID in env): visitors, page views, top pages, referrers, devices, countries, custom events.
  - Sanity leads: count, by source, by page, status breakdown, value.
  - Neon journeys: drop-off pages (free); top converting and non-converting paths (paid, locked card until licensed).
  - Ad spend: "Ad spend" document type in Sanity (month, channel, amount). Cost per lead and, from won-lead values, return on ad spend.
- Conversion rate by page (leads ÷ visitors). Period comparison: vs last period, vs same period last year.
- Insight flags on real data: free shows the top flag; the rest are locked cards with a count.
- License adapter stays demo (fake license from an env var on Jordan's test site) until the Portal license endpoint exists (Phase 5).

## Phase 3: Search Console (~1 week)

- One Google service account for all clients; key in each site's env. Jordan adds its email as a user on each Search Console property (manual, can't be done by API).
- Real Search Console adapter: top queries, impressions, clicks, average position, CTR, trends. Data runs 2-3 days behind: label as "last 28 days".
- Search insight flags on real data: search opportunity, missing page, fading page.

## Phase 4: package + setup (~1 week)

- Move everything into `@latz/insights` (private package, e.g. GitHub Packages).
- `/insights-setup` skill + script: install package, add schema fields, add Neon from the Vercel Marketplace to the client's team (manual click if the API can't do it; print the exact steps), create the tables, write env vars, register the site with the Portal, print the one manual Search Console step.
- "How to tag your ads" one-pager for clients (UTM builder link + examples).
- Pilot on one real client.

## Phase 5: paid tier on the Portal (3-4 weeks)

- License endpoint: site asks which features are on; Insights tab shows locked cards with Upgrade for the rest. Replaces the demo license adapter.
- Scheduled jobs: alerts (traffic drop, lead spike, no submissions in 10 days, new high-impact flag), monthly AI report email (Claude API + Resend), PDF/shareable report. Designs already done in Phase 2a.
- **Monthly report = the PN Nexus report, automated** (reference: Jordan's Feb 2026 PN Nexus report, 10 pages: executive summary, sources, top pages, CTA performance, journeys, devices, funnel, recommendations). Rules:
  - All numbers and percentage changes computed in code; Claude writes only the words around them (the manual report had "10.8% (up from 11.6%)", which is down).
  - Journeys come from real journey data, never estimated percentages. Anything estimated is labeled as an estimate.
  - Recommendations come from the insight flags, with the data behind each one and the work it points to (new pages, landing pages, form changes, SEO content).
  - Flags marked Done get a before/after section.
- Campaign link builder with QR codes (for flyers, mailers, vehicle wraps).
- Chart annotations ("launched Google Ads").
- Studio roles: dashboard-only login for a client's marketer.

## Phase 6: later

Google Business Profile (calls, directions, reviews; API needs approval), ad spend pulled automatically from Google Ads (needs Basic API access approval; one approval via Jordan's manager account covers all clients) and Meta (app + app review), call tracking (CallRail), Core Web Vitals (speed flags), scroll depth per page. Each new source gets a demo adapter alongside the real one.

---

## Draft tiers and pricing (to decide)

| Tier | Includes | Draft price |
|---|---|---|
| **Insights** (free, every new client) | Traffic, leads with source and path, lead status, drop-off pages, top insight flag, manual ad spend / cost per lead, Search Console basics, period comparison | $0 |
| **Growth** | Alerts, monthly AI report (PN Nexus style), all insight flags, full journey analysis, PDF/shareable reports, keyword opportunities, campaign link builder + QR | $49-79/mo |
| **Growth Pro** | Everything in Growth + monthly 30-min review call + up to 2 hrs/mo of optimization updates (work from the flags) | $149-199/mo |

Running cost per client: a few dollars a month at most (Vercel API comes with Pro, Search Console API is free, AI summaries are pennies, Resend, Neon free plan for typical sites). Growth is almost pure margin; Growth Pro is mostly Jordan's time.

Related: the review-request tool (TapSendReview) is a separate possible add-on (~$75/mo floated), not part of this spec.
