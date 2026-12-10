# 0002. Stack and exact version pins

**Status:** Accepted (starter 1.0.0)

**Decision:** Next 16 (App Router, Turbopack), React 19, next-sanity 13, Sanity 6,
Tailwind 3.4, Framer Motion 12. Every dependency is pinned to an exact version and
`.npmrc` has `save-exact=true`. `engines.node` was `>=22.12` (Sanity 6 needs it);
since 1.7.2 it was `24.x` (0028), since 1.8.0 `26.x`: superseded by 0029.
Deliberately **not** bumped: Tailwind 4, framer-motion 14, eslint 10,
@vercel/analytics 2.

**Why:** A client site must build the same way months later. Each major bump
changes conventions (Tailwind 4's config, next-sanity's draft mode) and is tested
on its own, not picked up by accident.

**Consequences:** No `^` or `~` ranges. No new dependency without asking Jordan.
Upgrades are deliberate: bump, test, note it in `CHANGELOG.md`. On every
next-sanity upgrade re-check `VisualEditingClient.js` and draft mode.
Node (26 since 0029) must be installed system-wide: Claude Code runs hooks with the Node
on the Windows PATH, not nvm's, so with nvm alone the lint hook doesn't lint (it
says "lint hook skipped" below Node 18.18, and shows nothing with no usable Node).
