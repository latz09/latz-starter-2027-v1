# 0024. Contact form spam guard, server-side, no outside service

**Status:** Accepted (starter 1.7.0). Supersedes 0017.

**Decision:** The contact form is guarded in `utils/spam/formGuard.js`, which
`pages/api/submitContactForm.js` calls. Field names come from
`contactConfig.spam`. It has four parts:

- **Honeypot field.** When it's filled, the bot gets a fake success with no
  `data._id`, so the browser records no lead event.
- **Signed timer token** from `pages/api/formToken.js`, an HMAC with
  `FORM_TOKEN_SECRET`. It must be 2 seconds to 2 hours old. A token that is too
  old or too new gets `retry: true` (the reason goes only to the log), and the
  form fetches a fresh token and retries once.
- **Strict cleaning** of every `formFields` entry.
- **A small score** that blocks at 3 with a real "contact us directly" error.
  - Strong signals: dotted Gmail, a gibberish or link-stuffed message.
  - Weak signals: a one-word name, a blank message, all selects on their first
    option. Together they add at most 1, so they never block on their own.

Each block logs one `[form-guard]` line with the score and reasons, never the IP
or user agent.

**Honeypot name:**
- Random per client, `f_` + 6 characters, written by `new-client`. The starter
  holds the placeholder `f_starter`.
- The name, id and label never contain a word browser autofill recognizes:
  company, name, email, mail, phone, tel, address, website, url, org, fax, zip.
  The name never equals a real field.
- The label is "Leave this field empty".
- The wrapper is `inert` and positioned off-screen (never `display:none`), with
  `aria-hidden`. The input has `tabIndex={-1}` and the password-manager opt-outs
  (`data-1p-ignore`, `data-lpignore`, `data-bwignore`, `data-form-type="other"`).

**Why:** Premier Federal Logistics got bot spam (Nov 2026); this guard stopped
it with no extra account, no visible challenge, and nothing new in the privacy
policy. Chrome autofilled the first honeypot name (`company_website`) on
`insights-test`, and real leads were silently dropped, hence the random,
autofill-safe name. The 1.6.2 audit found that weak signals alone could block a
real short enquiry, and that the log kept personal data.

**Consequences:**
- No Turnstile, reCAPTCHA or other outside service unless Jordan asks. If a bot
  check is ever needed on top, prefer Vercel BotID.
- Restyles keep the honeypot. `npm run check` blocks if the honeypot is gone,
  not `inert`, relabeled, named with an autofill word, or equal to a real field,
  and warns while it's `f_starter`; `-- --launch` blocks on `f_starter`.
- `FORM_TOKEN_SECRET` is per client and must be in Vercel. Without it the timer
  check is skipped.
