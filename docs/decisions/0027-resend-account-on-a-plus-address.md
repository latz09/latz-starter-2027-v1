# 0027. Each client has its own Resend account, on a plus address; live forms go to the client

**Status:** Accepted (starter 1.7.2). Supersedes 0020.

**Decision:** Jordan signs up one Resend account (free plan) per client as the
plus address `<user>+<slug>@latzwebdesign.com` on his own mailbox. `<user>` is
the `LATZ_EMAIL_USER` setting (an environment variable, like
`LATZ_CLIENTS_DIR`); `new-client` prints the exact address, or warns and prints
`<you>+<slug>@latzwebdesign.com` with the PowerShell line that sets it
(the same form as `LATZ_CLIENTS_DIR` in the README) when it's unset.
There is no catch-all on latzwebdesign.com, and none will be set up.
`RESEND_API_KEY` is the account's full-access key (runbook A2).
- **The plus address is only two things:** (1) the login of the client's Resend
  account, so the client never clicks a signup email, and (2) the inbox for
  Jordan's test submissions during the build.
- **Development:** `contactConfig.email.fromDomain` is empty. The form sends
  from Resend's test sender `onboarding@resend.dev`, which Resend only delivers
  to the account's own address, so `CLIENT_EMAIL` is the plus address. It sends
  the notification only; the auto-response is skipped and logged.
- **Final review**, once Jordan has DNS access (runbook A6): `npm run
  email-domain` adds `mail.<domain>` to the account and prints its DNS records.
  `npm run email-domain -- --verify` writes `fromDomain` once Resend says
  verified, never before. Mail then comes from `forms@mail.<domain>`.
- **Launch:** live forms always go to the client's inbox. `CLIENT_EMAIL`
  becomes the client's real inbox (runbook B3); `check -- --launch` blocks any
  `@latzwebdesign.com` address.
- **Hand-off (runbook B6):** the account (its plus-address login) belongs to the
  client. Note it in the hand-off. If the client wants their own login, invite
  them to the account; otherwise Jordan keeps the login.

**Why:** One account per client keeps each client's sending reputation, logs and
domains separate. A plus address reaches Jordan's inbox with no catch-all and
no new mailbox, and the setting keeps the starter free of a personal address.
A `mail.` subdomain leaves the client's current website and email untouched.
The test sender lets the form work all through development, before Jordan has
DNS access.

**Consequences:** No doc or message says "catch-all" or a bare
`<slug>@latzwebdesign.com`. `fromDomain` is never set by hand, and `new-client`
never writes it. The auto-response stays a paid add-on
(`features.autoResponseEmail`, off by default), never sent in test mode or to a
lead with no email. Every Resend result is checked; a failure logs one
`[contact-email]` line, with addresses masked. `email-domain` is Jordan's to run
(it writes to Resend and `contact.js`). It refuses latzwebdesign.com,
resend.dev, vercel.app and the starter. `check` warns while `fromDomain` is
empty. `check -- --launch` blocks unless it's set and verified, and blocks while
`CLIENT_EMAIL` is `@latzwebdesign.com`.
