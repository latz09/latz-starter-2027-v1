# 0015. Contact form API stays in `pages/api`

**Status:** Superseded by 0023 (starter 1.7.0). Was: Accepted (starter 1.0.0)

**Decision:** The contact form endpoint stays at `pages/api/submitContactForm.js`
(Pages Router API route), next to the App Router site. A move to an App Router
route handler (`app/api/.../route.js`) is possible later.

**Why:** It works, it carries the field contract (`phone`, `submittedAt`) and the
`emailLogo` override, and moving it is churn with no user-visible gain today.

**Consequences:** Don't move or duplicate it as part of unrelated work. If it
moves, that is its own change with a new record that supersedes this one, and the
form's fetch URL, `contactConfig` and the email templates move with it.
