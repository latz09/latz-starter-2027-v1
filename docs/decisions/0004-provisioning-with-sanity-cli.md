# 0004. Provisioning with the Sanity CLI's scriptable commands

**Status:** Accepted (starter 1.0.0)

**Decision:** `npm run new-client` copies the starter's committed tree and then
provisions Sanity with the CLI's scriptable commands: `organizations create`,
`projects create` (public `production` dataset), `cors add`, `tokens create`.
Each client gets its own Sanity organization, so the client owns it.

**Why:** `npm create sanity@latest` scaffolds its own files, forces a `/studio`
route, defaults to TypeScript and overwrites our pinned versions.

**Consequences:** Don't run `npm create sanity@latest` (or `sanity init`) in a
client repo. Don't put a client's project in Latz's own organization. `--org`
reuses an existing one only when there is a reason.
