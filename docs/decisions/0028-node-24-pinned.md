# 0028. Node is pinned to 24.x

**Status:** Superseded by 0029 (starter 1.8.0). Was: Accepted (starter 1.7.2).
Supersedes the `engines.node` line of 0002 (the rest of 0002 stands).

**Decision:** `package.json` has `"engines": { "node": "24.x" }` (Node 24 LTS).
`.npmrc` keeps `engine-strict=true`, so `npm ci` refuses any other major.
`new-client` refuses to run on anything but Node 24. Vercel follows `engines`,
so nothing is set in the Vercel project (runbook A4).

**Why:** With the open range `>=22.12`, Vercel built on the newest Node it
offered (26), not the Node the site was built and tested on locally. A pinned
major means the same Node on Jordan's machine and on Vercel, the same reasoning
as the exact dependency pins in 0002.

**Consequences:** Node 24 must be installed system-wide (Claude Code runs hooks
with the Node on the Windows PATH, not nvm's). Moving to the next LTS is a
deliberate starter change: bump `engines`, test, note it in `CHANGELOG.md`, and
supersede this record.
