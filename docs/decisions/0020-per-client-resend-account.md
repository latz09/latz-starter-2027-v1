# 0020. Each client has its own Resend account; test sender until final review

**Status:** Superseded by 0027 (starter 1.7.2). Was: Accepted (starter 1.7.0)

**Decision:** Jordan signs up one Resend account (free plan) per client as
`<slug>@latzwebdesign.com`, a catch-all address, so the client does nothing.
`RESEND_API_KEY` is its full-access key (runbook A2).
- **Development:** `contactConfig.email.fromDomain` is empty. The form sends
  from Resend's test sender `onboarding@resend.dev`, which Resend only delivers
  to the account's own address, so `CLIENT_EMAIL` is `<slug>@latzwebdesign.com`.
  It sends the notification only; the auto-response is skipped and logged.
- **Final review**, once Jordan has DNS access (runbook A6): `npm run
  email-domain` adds `mail.<domain>` to the account and prints its DNS records.
  `npm run email-domain -- --verify` writes `fromDomain` once Resend says
  verified, never before. Mail then comes from `forms@mail.<domain>`.
- **Launch:** `CLIENT_EMAIL` becomes the client's real inbox (runbook B3).
- **Hand-off (runbook B6):** the account (`<slug>@latzwebdesign.com`) belongs to
  the client. Note it in the hand-off. If the client wants their own login,
  invite them to the account; otherwise Jordan keeps the login.

**Why:** One account per client keeps each client's sending reputation, logs and
domains separate. A `mail.` subdomain leaves the client's current website and
email untouched. The test sender lets the form work all through development,
before Jordan has DNS access.

**Consequences:** `fromDomain` is never set by hand, and `new-client` never
writes it. The auto-response stays a paid add-on (`features.autoResponseEmail`,
off by default), never sent in test mode or to a lead with no email. Every Resend
result is checked; a failure logs one `[contact-email]` line, with addresses
masked. `email-domain` is Jordan's to run (it writes to Resend and
`contact.js`). It refuses latzwebdesign.com, resend.dev, vercel.app and the
starter. `check` warns while `fromDomain` is empty. `check -- --launch` blocks
unless it's set and verified, and blocks while `CLIENT_EMAIL` is
`@latzwebdesign.com`.
