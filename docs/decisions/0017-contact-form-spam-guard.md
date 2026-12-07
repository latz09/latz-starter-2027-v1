# 0017. Contact form spam guard, server-side, no outside service

**Status:** Superseded by 0024 (starter 1.7.0). Was: Accepted (starter 1.5.0)

**Decision:** The contact form is guarded in `utils/spam/formGuard.js`, called
by `pages/api/submitContactForm.js`: a honeypot field (fake success when filled),
a signed timer token from `pages/api/formToken.js` (HMAC with
`FORM_TOKEN_SECRET`, must be 2 seconds to 2 hours old), strict cleaning of every
`formFields` entry, and a small score (dotted Gmail, gibberish or link-stuffed
message, one-word name, blank message, all selects on their first option) that
blocks at 3 with a real "contact us directly" error. Names come from
`contactConfig.spam`. Each block logs one `[form-guard]` line.

**Honeypot name (starter 1.6.1):** random per client, `f_` + 6 characters,
written into `data/config/contact.js` by `new-client` (the starter holds the
placeholder `f_starter`). The name, id and label never contain a word browser
autofill recognizes (company, name, email, phone, address, website, url, org,
fax, zip): the label is "Leave this field empty". The wrapper is `inert`,
off-screen (never `display:none`), `aria-hidden`, and the input has
`tabIndex={-1}` plus the 1Password/LastPass/Bitwarden opt-outs
(`data-1p-ignore`, `data-lpignore`, `data-bwignore`, `data-form-type="other"`).
A honeypot fake success returns no `data._id`, so the browser records no lead
event and the visit is never marked converted.

**Why:** Premier Federal Logistics got bot spam (Nov 2026). This guard, live
there since Nov 18, stopped it with no extra account, no visible challenge, and
nothing new in the privacy policy. The honeypot was first named
`company_website`; on the `insights-test` run (Dec 2026) Chrome filled it from a
saved address that had a company name, so real leads got the fake success and
were silently dropped. Hence the random, autofill-safe name.

**Consequences:** No Turnstile, reCAPTCHA or other outside service unless Jordan
asks; if a bot check is ever needed on top, prefer Vercel BotID over Turnstile.
Restyles keep the honeypot in `ContactForm.js` and `npm run check` blocks if it's
gone, not `inert`, labeled differently, or named with an autofill word (and warns
while it's still `f_starter`). `FORM_TOKEN_SECRET` is per client (new-client generates it) and must be in
Vercel. Without it the timer check is skipped, so the site still builds and runs
with no env.
