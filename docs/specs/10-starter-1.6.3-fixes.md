# 10: Starter 1.7.0 fix list (from the 1.6.2 pre-client audit)

**Latz Web Design, Claude Code project**
**Started:** Dec 4, 2026, from the read-only audit of latz-starter 1.6.2 (Claude Code, Dec 3-4). Planned as 1.6.3, released as **1.7.0** (new features: `email-domain`, `check --launch`). The file keeps its name because other docs link to it.
**Rule (Jordan, Dec 4):** everything in this list is fixed and patched in the starter **before** the starter is used on a real client. Only the starter template is in scope (no checks on existing live clients).
**Status:** Pass 1 (code + checks) **done**, commit `6745a40` on `release/1.7.0`. Pass 2 (docs) **done** on the same branch. **Pass 1b** (small code follow-ups, below) **done** on the same branch. Then verification on a fresh throwaway client.

**Plan:** a release build per decision 0010 on `release/1.7.0`: (1) code + checks, (2) docs pass driven by runbook 09, (1b) the code follow-ups the docs pass found. Then run the verification list (bottom) on a **fresh throwaway client made from 1.7.0** (`npm run new-client -- --org obe0ky18u ...`), following the new runbook end to end, not on `insights-test`. Then Jordan sends runbook 09, spec 07 and this doc to the claude.ai Project chat, which updates the Project copies.

---

## Decisions (Dec 4)

| # | Decision |
|---|---|
| 0019 | Leads get a path ID: `_id: leads.<uuid>`. Path documents are private even in a public dataset; the site's own reads stay tokenless. **Verified on `insights-test` Dec 4** (see test below): not publicly readable, listed and editable in Studio, still private after a Studio publish. New decision record next to 0005. |
| 0020 | Each client gets its own Resend **account** (free plan; "team" in the first draft, "account" as built) that Jordan creates with `<client-slug>@latzwebdesign.com` (catch-all, so no client step). **Dev:** `contactConfig.email.fromDomain` is empty, the route sends from `onboarding@resend.dev` (Resend only delivers that to the account's own address), `CLIENT_EMAIL` = the Resend signup address, auto-response skipped with a log line. **Final review (Jordan gets DNS access then):** `npm run email-domain` adds `mail.<domain>` to Resend and prints the DNS records (only on the `mail.` subdomain, so the client's current site and email are untouched); `npm run email-domain -- --verify` checks, and **writes `fromDomain` into the contact config once Resend says verified**. `new-client` does not write `fromDomain`. **Launch:** `check --launch` blocks unless `fromDomain` is set and verified in Resend; `CLIENT_EMAIL` switches to the client's real inbox. |
| S6 | Under DNT/GPC the journey is not sent with the form (matches the privacy policy). |
| S7 | Canonical URL is **www** (Vercel's recommendation; `new-client` already writes it). Vercel primary domain = www, apex redirects to it. During dev, `NEXT_PUBLIC_SITE_URL` in Vercel = `https://<client-slug>.latzwebdesign.com`; at launch overwrite with `https://www.<domain>` and redeploy. Docs that say `https://clientdomain.com` change to www. |
| S8 | Clients never use a vercel.app URL. Dev preview is `<client-slug>.latzwebdesign.com` (Jordan's domain, wildcard DNS: only the Vercel domain is added). **As decided in the docs pass (Dec 4):** `new-client` adds localhost, apex, www **and** the preview origin to Sanity CORS at A1 (apex + www are harmless before launch and save a launch step); at launch (B3) only the preview origin is removed; the preview domain comes off the Vercel project before the transfer (B1). Decision 0021, superseding 0006. Runbook drops the vercel.app CORS step. |
| S9 | `npm run check -- --launch` turns the B4 warnings into blockers. |
| S10 | Drop IP and user agent from the `[form-guard]` log (keep score and reasons). **As built (1.7.2):** every line says which way it went: a block logs `blocked:true` with the reason, a scored request that still passes logs `blocked:false` with its score and reasons (it was `reason: score-passed` before 1.7.2). No effect on Vercel Analytics, custom events, Neon journeys or spam scoring. |

## Pass 1: code and checks

**Blockers**
- 0019: `submitContactForm.js` creates leads with `_id: leads.${randomUUID()}`.
- 0019 (new): hide "Create new" for `contactForm` in Studio (Studio can only make root IDs, which would be public). Leads come from the API only.
- 0020: sender from `contactConfig.email.fromDomain`; empty = test mode (`onboarding@resend.dev`, notification only, auto-response skipped and logged). `scripts/email-domain.mjs` (`npm run email-domain`: add domain + print records; `--verify`: check status, write `fromDomain` when verified; idempotent), needs a full-access Resend key. `check` warns while `fromDomain` is empty; `check --launch` blocks unless set and verified.
- B3: inspect each Resend `{ data, error }`; log one `[contact-email]` line (error name + message, no PII).

**Should fix**
- S1: 500 with the "contact us directly" message only when the email and the save both failed.
- S2: try/catch around `fetchSeoSettings()`, fall back to `contactConfig.branding`.
- S3: `SANITY_API_TOKEN` required in `check`.
- S4: weak signals alone never block (one-word name + blank message + first select option must pass).
- S5: deny `Read(./.env.neon)` in `.claude/settings.json`.
- S6: no journey in the form payload when `journeyOptedOut()`.
- S7: `new-client` keeps writing `https://www.<domain>`.
- S9 + launch guards in `check --launch`: all B4 items, sender domain set and verified in Resend (not `latzwebdesign.com`, not `resend.dev`), privacy policy date not the starter's date, an unauthenticated `contactForm` query returns `[]`, SEO cache raised for launch.
- S10: `[form-guard]` log without ip/ua; `blocked:true` on a block, `blocked:false` on a scored pass (1.7.2).

**New (Dec 4)**
- Preview noindex: the dev preview (`*.latzwebdesign.com`, `*.vercel.app`) must not be indexed (`X-Robots-Tag: noindex` / robots disallow when the site URL isn't the client's domain), unless the starter already does this. **As built:** already there before 1.7.0: `proxy.js` sends `X-Robots-Tag: noindex, nofollow` on every `*.latzwebdesign.com` and `*.vercel.app` host (by host, not by comparing with the site URL). No change needed.

**Minor (all in, per Jordan)**
- `captureTouch` on a 404 landing.
- `SEND_EARLY_AT` 25 (stay under 16 kb).
- Token expired / resubmit within 2 s: client gets a fresh token, waits, retries once. **As built:** the 400 JSON carries `retry: true`, never the reason (the reason goes only to the `[form-guard]` log).
- Time zone into `contactConfig`.
- Optional email field: skip replyTo and the auto-response when there's no email.
- `check` warns while the privacy date equals the starter date.
- Location: footer checked before header/nav.
- `check.mjs` header comment (it connects with `DATABASE_URL` now).

## Pass 2: docs (driven by runbook 09): done Dec 4

Decided in the docs pass (Jordan): one numbering everywhere, the runbook's A1-A6 (A5.1-A5.6 for the build) and B1-B6; 0005, 0015, 0017 and 0018 get full superseding records (0022-0025) rather than notes; `email-domain` stays Jordan-only, so it is **not** in the allow list (the line below said otherwise). Resend ownership (B6, decision 0020): the account belongs to the client, noted in the hand-off; Jordan keeps the login unless the client wants their own.

- One step numbering across runbook, START-HERE, HANDBOOK, README; cross-references fixed.
- Order: `check` after transfer/Neon/domain (B4), in CLAUDE.md, HANDBOOK and README too.
- A2: create the client's Resend team with `<client-slug>@latzwebdesign.com`; `RESEND_API_KEY` = its full-access key; `CLIENT_EMAIL` = that same address during dev (test sender only delivers there).
- New A6 (final review, when DNS access arrives): `npm run email-domain`, add the records on `mail.<domain>` at the registrar, `npm run email-domain -- --verify`, commit the config change.
- Launch: `CLIENT_EMAIL` → the client's real inbox (Vercel + `.env.local`), redeploy.
- Dev preview subdomain `<client-slug>.latzwebdesign.com` replaces vercel.app everywhere (site URL, CORS). Part B: remove the preview subdomain from the project **before** the transfer (it's Jordan's domain), and from Sanity CORS.
- www everywhere for the site URL.
- B4 uses `npm run check -- --launch`.
- Neon 0.25 CU / scale-to-zero in the B2 table.
- CMS guide must include the Leads section (B6).
- Honeypot output text, `--dir` override, `.env.neon` in the HANDBOOK deny list.
- README / HANDBOOK: all four `pages/api` routes, sanity/components list, full `.env.local` list, allow list incl. `insights-db -- --dry-run` and `email-domain`, "metadata falls back to example.com" corrected, remove-page also deletes section components, docs/README lists `docs/specs/`.
- CHANGELOG 1.6.2 date (says Dec 4 but shipped Dec 3).
- Spec 07 marked "as built" with the stale lines fixed (both copies).
- Decisions: new records for 0019 (path IDs), 0020 (per-client Resend team, test sender in dev, verified `mail.` subdomain at final review) and S8 (superseding 0006); notes on 0005 (who reads `.env.local`), 0015 (all Pages Router routes, field contract), 0017 (autofill word list incl. mail/tel, "honeypot equals a real field" blocker), 0018 (no Neon in dev, 90-day first touch). From now on supersede instead of editing in place. **As built:** 0019, 0020, 0021 (S8, supersedes 0006), 0022-0025 (supersede 0005, 0015, 0017, 0018).

## Pass 1b: code follow-ups (on `release/1.7.0`, before the merge)

Found in the docs pass. The docs already describe the end state.

1. `scripts/new-client.mjs`: also add `https://<slug>.latzwebdesign.com` to Sanity CORS (with credentials). Its next-steps text: in Vercel, override `NEXT_PUBLIC_SITE_URL` with the preview URL (A4).
2. `scripts/new-client.mjs`: add `<slug>.latzwebdesign.com` (that client's preview host only, not all of latzwebdesign.com) to `ignoredReferrers` in `data/config/insights.js`, so a click from the old preview after launch isn't a new source.
3. `scripts/seed.mjs`: refuse `contactForm` documents (leads only from the API, decision 0019).
4. `scripts/check.mjs`: the SEO-cache launch check only blocks on the literal `revalidate: 10`; require `300`.
5. `scripts/check.mjs` off-machine list ("Add the live domain to Sanity CORS"): remove the preview origin from CORS and the preview domain from the Vercel project.
6. "Metadata falls back to example.com" is wrong (only the sitemap does): fix the strings in `new-client.mjs` (missing `--domain` warning) and `check.mjs` (site URL message).

## 0019 Studio test (insights-test): PASSED Dec 4

1. Incognito `*[_type=="contactForm"]{_id,name,email}` on `uc6k86dy`: returned all 8 test leads (names + emails). Exposure confirmed.
2. Created `leads.path-test-1` with `npx sanity documents create test-lead.json` in the insights-test folder.
3. Incognito `*[_id=="leads.path-test-1"]`: `[]`. Private.
4. Studio: Path Test listed in Leads; Status changed, note added, published.
5. Incognito again after the publish: still `[]`.
6. To do: delete Path Test and the 8 old root-ID test leads in Studio.

## Verification after 1.7.0 (Pass 1b included)

On a **fresh throwaway client** made from 1.7.0 (`npm run new-client -- --org obe0ky18u ...`), following runbook 09 end to end (A1-B6), not on `insights-test`.

- A1: `new-client` output shows CORS for localhost, apex, www and the preview subdomain; `ignoredReferrers` has the preview host.
- 0019: unauthenticated GROQ for `contactForm` returns `[]`; lead visible and editable in Studio; no "Create" or "Duplicate" for leads; `npm run seed` refuses a `contactForm` file.
- 0020 dev mode: empty `fromDomain`, submit → notification arrives at the Resend account address from `onboarding@resend.dev`; auto-response skipped with a log line.
- 0020/B3: wrong sender logs one `[contact-email]` line; verified `mail.` domain delivers the notification from `forms@mail.<domain>` (and the auto-response only with `features.autoResponseEmail` on).
- `email-domain`: run twice is safe; `--verify` writes `fromDomain` only when verified.
- S1/S2: with the Sanity read failing (offline, or a wrong project ID; blanked keys are not enough) and Resend unset, the form shows the "contact us directly" error and the emails fall back to `contactConfig.branding`.
- S4: a code-level test, since the default form has no select field: call `scoreSubmission` (`utils/spam/formGuard.js`) with "Sarah", an empty message and a select field on its first option → `blocked: false`.
- `check --launch` fails on a fresh client and passes on a fully set-up one (SEO cache: fails at 10 and at any value but 300).
- A4/B1/B3: preview on `<slug>.latzwebdesign.com` noindexed; preview domain removed before the transfer; preview origin removed from CORS at B3.
- `npm run build`, `npm run lint`, `npm run check` in the starter.
