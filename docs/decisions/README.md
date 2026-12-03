# Decisions

Why the build is the way it is. One short file per decision, so you (or Claude)
can see the reason before changing something structural.

## Format

`NNNN-short-title.md`, five to fifteen lines:

- **Status**: Accepted, or Superseded by NNNN.
- **Decision**: what we do.
- **Why**: the reason, in a sentence or two.
- **Consequences**: what it rules out, what not to do because of it.

## Changing a decision

Don't work around a record quietly. Write a new record that says what changed
and why, set the old one's Status to `Superseded by NNNN`, and leave the old
text as it was.

## Numbering

`0001`–`0099` come from the starter and ship with every client (new-client
copies this folder). A client project adds its own records from `0100` up, so
the two never collide. A client record that should apply to every client goes
to the starter through `/promote`.

## Index

| # | Decision |
|---|---|
| [0001](0001-one-repo-per-client-embedded-studio.md) | One repo per client, Sanity Studio embedded at `/latz-studio` |
| [0002](0002-stack-and-exact-pins.md) | Stack and exact version pins; what is deliberately not bumped |
| [0003](0003-javascript-only.md) | `.js` only, never `.ts` |
| [0004](0004-provisioning-with-sanity-cli.md) | `new-client` provisions with the Sanity CLI's scriptable commands; one organization per client |
| [0005](0005-sanity-tokens.md) | Which code uses which Sanity token |
| [0006](0006-cors-origins.md) | CORS: localhost, live domain and www only, no wildcards |
| [0007](0007-jordan-controls-push-and-deploy.md) | Jordan pushes and deploys; deny rules are guardrails |
| [0008](0008-skills-with-manual-invocation.md) | Skills, not commands, and only run when typed |
| [0009](0009-scripts-first.md) | Mechanical work is Node scripts; skills do the judgment |
| [0010](0010-starter-edited-through-promote.md) | The starter changes only through `/promote` (or a release build) |
| [0011](0011-starter-owned-components.md) | `Section`, `ButtonLink` and other starter components are starter-owned |
| [0012](0012-figma-is-source-of-truth.md) | The Figma design is the source of truth |
| [0013](0013-screenshot-naming.md) | Screenshot naming: `NN-<page-slug>-page-<section-name>.ext` |
| [0014](0014-seeding-fill-empty.md) | Seeding is fill-empty only; Jordan runs the real seed |
| [0015](0015-contact-api-in-pages-router.md) | The contact form API stays in `pages/api` for now |
| [0016](0016-buttons-from-the-client-design.md) | Button styling comes from the client's design (`/theme`); no button kits |
| [0017](0017-contact-form-spam-guard.md) | Contact form spam guard: autofill-safe random honeypot, signed timer token, score; no outside service |
| [0018](0018-client-insights-tracking.md) | Client Insights tracking: first-party, cookieless, journeys in the client's Neon, new session per campaign, 13-month cleanup |
