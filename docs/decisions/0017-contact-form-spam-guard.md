# 0017. Contact form spam guard, server-side, no outside service

**Status:** Accepted (starter 1.5.0)

**Decision:** The contact form is guarded in `utils/spam/formGuard.js`, called
by `pages/api/submitContactForm.js`: a honeypot field (fake success when filled),
a signed timer token from `pages/api/formToken.js` (HMAC with
`FORM_TOKEN_SECRET`, must be 2 seconds to 2 hours old), strict cleaning of every
`formFields` entry, and a small score (dotted Gmail, gibberish or link-stuffed
message, one-word name, blank message, all selects on their first option) that
blocks at 3 with a real "contact us directly" error. Names come from
`contactConfig.spam`. Each block logs one `[form-guard]` line.

**Why:** Premier Federal Logistics got bot spam (Nov 2026). This guard, live
there since Nov 18, stopped it with no extra account, no visible challenge, and
nothing new in the privacy policy.

**Consequences:** No Turnstile, reCAPTCHA or other outside service unless Jordan
asks; if a bot check is ever needed on top, prefer Vercel BotID over Turnstile.
Restyles keep the honeypot in `ContactForm.js` and `npm run check` blocks if it's
gone. `FORM_TOKEN_SECRET` is per client (new-client generates it) and must be in
Vercel. Without it the timer check is skipped, so the site still builds and runs
with no env.
