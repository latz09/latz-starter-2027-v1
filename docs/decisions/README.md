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
text as it was. That holds for small additions too: a record that needs a new
paragraph gets a superseding record that restates it in full, never an edit in
place (0005, 0006, 0015, 0017 and 0018 were superseded this way in 1.7.0, 0020 in
1.7.2).

## Numbering

`0001`–`0099` come from the starter and ship with every client (new-client
copies this folder). A client project adds its own records from `0100` up, so
the two never collide. A client record that should apply to every client goes
to the starter through `/promote`.

## Index

| # | Decision |
|---|---|
| [0001](0001-one-repo-per-client-embedded-studio.md) | One repo per client, Sanity Studio embedded at `/latz-studio` |
| [0002](0002-stack-and-exact-pins.md) | Stack and exact version pins; what is deliberately not bumped (Node line superseded by 0028, then 0029) |
| [0003](0003-javascript-only.md) | `.js` only, never `.ts` |
| [0004](0004-provisioning-with-sanity-cli.md) | `new-client` provisions with the Sanity CLI's scriptable commands; one organization per client |
| [0005](0005-sanity-tokens.md) | ~~Which code uses which Sanity token~~ Superseded by 0022 |
| [0006](0006-cors-origins.md) | ~~CORS: localhost, live domain and www only, no wildcards~~ Superseded by 0021 |
| [0007](0007-jordan-controls-push-and-deploy.md) | Jordan pushes and deploys; deny rules are guardrails |
| [0008](0008-skills-with-manual-invocation.md) | Skills, not commands, and only run when typed |
| [0009](0009-scripts-first.md) | Mechanical work is Node scripts; skills do the judgment |
| [0010](0010-starter-edited-through-promote.md) | The starter changes only through `/promote` (or a release build) |
| [0011](0011-starter-owned-components.md) | `Section`, `ButtonLink` and other starter components are starter-owned (ButtonLink part superseded by 0026) |
| [0012](0012-figma-is-source-of-truth.md) | The Figma design is the source of truth |
| [0013](0013-screenshot-naming.md) | Screenshot naming: `NN-<page-slug>-page-<section-name>.ext` |
| [0014](0014-seeding-fill-empty.md) | Seeding is fill-empty only; Jordan runs the real seed |
| [0015](0015-contact-api-in-pages-router.md) | ~~The contact form API stays in `pages/api` for now~~ Superseded by 0023 |
| [0016](0016-buttons-from-the-client-design.md) | ~~Button styling comes from the client's design (`/theme`); no button kits~~ Superseded by 0026 |
| [0017](0017-contact-form-spam-guard.md) | ~~Contact form spam guard~~ Superseded by 0024 |
| [0018](0018-client-insights-tracking.md) | ~~Client Insights tracking~~ Superseded by 0025 |
| [0019](0019-leads-use-private-path-ids.md) | Leads use private `leads.<uuid>` path IDs and come only from the contact API; no Create/Duplicate in Studio |
| [0020](0020-per-client-resend-account.md) | ~~One Resend account per client; test sender in dev~~ Superseded by 0027 |
| [0021](0021-cors-and-preview-subdomain.md) | CORS: localhost, apex, www and the dev preview `<slug>.latzwebdesign.com` (removed at launch); never vercel.app; www canonical |
| [0022](0022-sanity-tokens-and-env-files.md) | Which code uses which Sanity token; which scripts read `.env.local`; Claude never does |
| [0023](0023-api-routes-in-pages-router.md) | The four API routes stay in `pages/api`; the contact route's field contract |
| [0024](0024-contact-form-spam-guard.md) | Contact form spam guard: autofill-safe random honeypot, signed timer token with one retry, score where weak signals never block alone; no outside service |
| [0025](0025-client-insights-tracking.md) | Client Insights tracking: first-party, cookieless, journeys in the client's Neon from launch, new session per campaign, 13-month cleanup |
| [0026](0026-button-styles-module.md) | Button styles live in `buttonStyles.js` (shared with server components), styled by `/theme` from the client's design; tertiary = text link + arrow by default; no kits |
| [0027](0027-resend-account-on-a-plus-address.md) | One Resend account per client, signed up as the plus address `<user>+<slug>@latzwebdesign.com` (`LATZ_EMAIL_USER`; Resend login + dev test inbox only, no catch-all); test sender in dev; live forms go to the client's inbox |
| [0028](0028-node-24-pinned.md) | ~~Node pinned to `24.x` (LTS)~~ Superseded by 0029 |
| [0029](0029-node-26-pinned.md) | Node pinned to `26.x` (LTS): `engine-strict`, same major locally and on Vercel; read `status`, never `statusText` |
| [0030](0030-output-formats-and-json-schemas.md) | Markdown for agents, HTML for people, JSON as the only source; scripts render the views; Claude never reads HTML as input; every JSON type has a draft 2020-12 schema in `docs/schemas/` (Portal-ready), checked by `npm run validate` and `check` |
