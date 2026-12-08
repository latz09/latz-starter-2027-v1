# Contact form

Moved from `CLAUDE.md` in 1.8.0 (B0). Read it before touching the form, `pages/api/submitContactForm.js`, `emails/`, `utils/spam/` or the `contactForm` schema.

- `data/config/contact.js` (`contactConfig`) is the single source of truth:
  branding, `formFields`, `messaging`, `features.autoResponseEmail` (paid add-on,
  default `false`).
- Field names are `phone` and `submittedAt` everywhere (config, API route, schema,
  emails). Form lives in `components/forms/`. `emailLogo` is on `seoSettings` and
  overrides the config logo in `pages/api/submitContactForm.js`.
- **Email look:** only the logo (and the name, phone and email the emails show)
  comes from SEO Settings. The colors come from the theme: `npm run theme` writes
  `emailColors` in `data/config/theme.js` and `contactConfig.branding.colors`
  reads it. Never put a brand hex in `emails/` (the neutral grays of the shell
  stay). Every email sends its own
  plain-text part (`emails/plainText.js`, Resend's `text`); when the HTML email
  changes, change the text builder with it.
- If the design's fields differ from the defaults, edit `contactConfig.formFields`
  and `sanity/schemaTypes/contactForm.js` together.
- Any button that changes behavior after a successful submit must stop being
  `type="submit"` (native required-field validation blocks the click otherwise).
- **Leads only from the API, with `leads.` IDs** (decision 0019).
  `pages/api/submitContactForm.js` creates every lead (`contactForm`) with
  `_id: leads.<uuid>`: a path ID, private even in a public dataset, so page reads
  stay tokenless. Never re-enable Create or Duplicate for `contactForm` in Studio
  (`sanity/leads.js`, wired in `sanity.config.js`): Studio can only make public
  root IDs. Never seed, script or migrate a lead with a root ID. Editing,
  publishing and deleting leads in Studio is fine. Studio lists them as
  **Leads** in the **Edit Content** tool (`structure.js`, `sanity.config.js`);
  every doc and the CMS guide use those two labels.
- **Sender** (decision 0027): `contactConfig.email.fromDomain` empty = test mode
  (`onboarding@resend.dev`, notification only, delivered only to the Resend
  account's own login, the plus address `<user>+<slug>@latzwebdesign.com` that
  `new-client` prints from `LATZ_EMAIL_USER`, which is `CLIENT_EMAIL` during
  dev). The plus address is only the Resend login and the build's test inbox;
  there is no catch-all. Live forms always go to the client's inbox
  (`CLIENT_EMAIL` at launch, B3).
  Jordan's `npm run email-domain -- --verify` writes it at final review (runbook
  A6); never set it by hand. Every Resend result is checked and a failure logs one
  `[contact-email]` line, addresses masked.
- **Spam guard** (`utils/spam/formGuard.js`, decision 0024): honeypot, signed
  timer token (`FORM_TOKEN_SECRET`), field cleaning, score. Keep the honeypot
  block in `ContactForm.js` through every restyle; if the name or message field
  is renamed, update `contactConfig.spam` to match. Blocks log one
  `[form-guard]` line (Vercel logs). No Turnstile, reCAPTCHA or other outside
  service unless Jordan asks.
- **The honeypot must never be autofilled** (Chrome once filled
  `company_website` and real leads were dropped). Its name is random per client
  (`f_` + 6 characters, new-client writes it into `contactConfig.spam.honeypotField`;
  the starter holds `f_starter`). Name, id and label never contain company, name,
  email, mail, phone, tel, address, website, url, org, fax or zip, and the name
  never equals a real field; the label stays "Leave
  this field empty"; keep `inert`, off-screen positioning (not `display:none`),
  `aria-hidden`, `tabIndex={-1}` and the `data-1p-ignore`/`data-lpignore`/
  `data-bwignore`/`data-form-type` attributes. Only a saved lead
  (`result.data?._id`) pushes the journey `lead` event.
- **Leads carry their source** (decision 0025): the form sends `attribution`,
  the route cleans it with `cleanAttribution` and saves `firstTouch`,
  `lastTouch`, `journey`, `submittedFrom`, `sessionId` and `status: 'new'`. Keep
  both through every restyle. `status`/`value`/`notes` are the client's to edit.
