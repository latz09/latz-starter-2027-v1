# 0019. Leads use private path IDs and come only from the contact API

**Status:** Accepted (starter 1.7.0)

**Decision:** `pages/api/submitContactForm.js` creates every lead (`contactForm`)
with a path ID, `_id: leads.<uuid>`. In Sanity a path document (an ID with a dot)
can't be read without a token, even in a public dataset, so the site's page reads
stay tokenless (0022) and leads stay private. Studio can only create root IDs,
which anyone could read, so it gets no Create and no Duplicate for `contactForm`
(`sanity/leads.js`, wired in `sanity.config.js`: `schema.templates` and
`document.actions`). Editing, publishing and deleting a lead still work. Leads
come only from the API: never from Studio, `npm run seed`, a script or a migration.

**Why:** The 1.6.2 audit found that an unauthenticated GROQ query returned every
lead's name and email from the public dataset. Tested on `insights-test` (Dec 4,
2026): a `leads.` document returns `[]` to an incognito query, is listed and
editable in Studio, and stays private after a Studio publish. Making the whole
dataset private would put a token on every page read instead.

**Consequences:** Never re-enable Create or Duplicate for `contactForm`, and never
write a lead with a root ID. `npm run check -- --launch` blocks if an
unauthenticated `contactForm` query finds anything, or if the editor token finds a
lead outside `leads.*`. Clients made before 1.7.0 move their leads by hand.
