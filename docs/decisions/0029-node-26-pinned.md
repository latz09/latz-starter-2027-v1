# 0029. Node is pinned to 26.x

**Status:** Accepted (starter 1.8.0). Supersedes 0028.

**Decision:** `package.json` has `"engines": { "node": "26.x" }` (Node 26 LTS).
`.npmrc` keeps `engine-strict=true`, so `npm ci` refuses any other major.
`new-client` refuses to run on anything but Node 26. Vercel follows `engines`,
so nothing is set in the Vercel project (runbook A4).

**Why:** Node 26 became LTS on Oct 28, 2026 and Vercel defaults new projects to
it (24.x is still offered, Maintenance LTS to Apr 30, 2028). Moving now keeps
new clients on the current LTS for longer. The reasoning of 0028 stands: one
pinned major, the same on Jordan's machine and on Vercel. Tested on 26.15.0
(npm 11.21.3): `npm ci`, build, lint, `check`, dev pages and Studio, sharp loads.

**Consequences:** Node 26 must be installed system-wide (Claude Code runs hooks
with the Node on the Windows PATH, not nvm's). On Node 26, HTTP/2 responses in
Vercel Functions have an empty `statusText`: code reads `status`, never
`statusText` (the starter has none). If anything breaks on 26, the fallback is
`24.x` in `engines` and `new-client` (one line each). Moving to the next LTS is
a deliberate starter change: bump `engines`, test, note it in `CHANGELOG.md`,
and supersede this record.
