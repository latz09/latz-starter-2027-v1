# 10: Starter 1.6.3 fix list (from the 1.6.2 pre-client audit)

**Latz Web Design, Claude Code project**
**Started:** Dec 4, 2026, from the read-only audit of latz-starter 1.6.2 (Claude Code, Dec 3-4).
**Rule (Jordan, Dec 4):** everything in this list is fixed and patched in the starter **before** the starter is used on a real client. Only the starter template is in scope (no checks on existing live clients).
**Status:** decisions made, B1 Studio test **passed** (Dec 4), B2 design settled (Dec 4), not built yet.

**Plan:** two `/promote` passes into 1.6.3: (1) code + checks, (2) docs pass driven by runbook 09. Then re-run the verification list (bottom) on `insights-test`. Then update the master runbook 09 and spec 07 in this Project.

---

## Decisions (Dec 4)

| # | Decision |
|---|---|
| B1 | Leads get a path ID: `_id: leads.<uuid>`. Path documents are private even in a public dataset; the site's own reads stay tokenless. **Verified on `insights-test` Dec 4** (see test below): not publicly readable, listed and editable in Studio, still private after a Studio publish. New decision record next to 0005. |
| B2 | Each client gets a Resend team (free plan) that Jordan creates with `<client-slug>@latzwebdesign.com` (catch-all, so no client step). **Dev:** `contactConfig.email.fromDomain` is empty, the route sends from `onboarding@resend.dev` (Resend only delivers that to the account's own address), `CLIENT_EMAIL` = the Resend signup address, auto-response skipped with a log line. **Final review (Jordan gets DNS access then):** `npm run email-domain` adds `mail.<domain>` to Resend and prints the DNS records (only on the `mail.` subdomain, so the client's current site and email are untouched); `npm run email-domain -- --verify` checks, and **writes `fromDomain` into the contact config once Resend says verified**. `new-client` does not write `fromDomain`. **Launch:** `check --launch` blocks unless `fromDomain` is set and verified in Resend; `CLIENT_EMAIL` switches to the client's real inbox. |
| S6 | Under DNT/GPC the journey is not sent with the form (matches the privacy policy). |
| S7 | Canonical URL is **www** (Vercel's recommendation; `new-client` already writes it). Vercel primary domain = www, apex redirects to it. During dev, `NEXT_PUBLIC_SITE_URL` in Vercel = `https://<client-slug>.latzwebdesign.com`; at launch overwrite with `https://www.<domain>` and redeploy. Docs that say `https://clientdomain.com` change to www. |
| S8 | Clients never use a vercel.app URL. Dev preview is `<client-slug>.latzwebdesign.com` (Jordan's domain). Sanity CORS: localhost + preview subdomain during dev; at launch add www + apex, remove the preview subdomain. New decision record superseding 0006. Runbook drops the vercel.app CORS step. |
| S9 | `npm run check -- --launch` turns the B4 warnings into blockers. |
| S10 | Drop IP and user agent from the `[form-guard]` log (keep score and reasons). No effect on Vercel Analytics, custom events, Neon journeys or spam scoring. |

## Pass 1: code and checks

**Blockers**
- B1: `submitContactForm.js` creates leads with `_id: leads.${randomUUID()}`.
- B1 (new): hide "Create new" for `contactForm` in Studio (Studio can only make root IDs, which would be public). Leads come from the API only.
- B2: sender from `contactConfig.email.fromDomain`; empty = test mode (`onboarding@resend.dev`, notification only, auto-response skipped and logged). `scripts/email-domain.mjs` (`npm run email-domain`: add domain + print records; `--verify`: check status, write `fromDomain` when verified; idempotent), needs a full-access Resend key. `check` warns while `fromDomain` is empty; `check --launch` blocks unless set and verified.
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
- S10: `[form-guard]` log without ip/ua.

**New (Dec 4)**
- Preview noindex: the dev preview (`*.latzwebdesign.com`, `*.vercel.app`) must not be indexed (`X-Robots-Tag: noindex` / robots disallow when the site URL isn't the client's domain), unless the starter already does this.

**Minor (all in, per Jordan)**
- `captureTouch` on a 404 landing.
- `SEND_EARLY_AT` 25 (stay under 16 kb).
- Token expired / resubmit within 2 s: client gets a fresh token, waits, retries once (`reason` field in the 400 JSON).
- Time zone into `contactConfig`.
- Optional email field: skip replyTo and the auto-response when there's no email.
- `check` warns while the privacy date equals the starter date.
- Location: footer checked before header/nav.
- `check.mjs` header comment (it connects with `DATABASE_URL` now).

## Pass 2: docs (driven by runbook 09)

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
- Decisions: new records for B1 (path IDs), B2 (per-client Resend team, test sender in dev, verified `mail.` subdomain at final review) and S8 (superseding 0006); notes on 0005 (who reads `.env.local`), 0015 (all Pages Router routes, field contract), 0017 (autofill word list incl. mail/tel, "honeypot equals a real field" blocker), 0018 (no Neon in dev, 90-day first touch). From now on supersede instead of editing in place.

## B1 Studio test (insights-test): PASSED Dec 4

1. Incognito `*[_type=="contactForm"]{_id,name,email}` on `uc6k86dy`: returned all 8 test leads (names + emails). Exposure confirmed.
2. Created `leads.path-test-1` with `npx sanity documents create test-lead.json` in the insights-test folder.
3. Incognito `*[_id=="leads.path-test-1"]`: `[]`. Private.
4. Studio: Path Test listed in Leads; Status changed, note added, published.
5. Incognito again after the publish: still `[]`.
6. To do: delete Path Test and the 8 old root-ID test leads in Studio.

## Verification after 1.6.3

- B1: unauthenticated GROQ for `contactForm` returns `[]`; lead visible and editable in Studio; no "Create" for leads.
- B2 dev mode: empty `fromDomain`, submit → notification arrives at the Resend account address from `onboarding@resend.dev`; auto-response skipped with a log line.
- B2/B3: wrong sender logs one `[contact-email]` line; verified `mail.` domain delivers both emails.
- `email-domain`: run twice is safe; `--verify` writes `fromDomain` only when verified.
- S1/S2: with Resend and the Sanity token unset locally, the form shows the "contact us directly" error.
- S4: "Sarah" + empty message + first select option → `blocked=false`.
- `check --launch` fails on a fresh client and passes on a fully set-up one.
- `npm run build`, `npm run lint`, `npm run check` in the starter.
