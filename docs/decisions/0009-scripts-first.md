# 0009. Scripts first

**Status:** Accepted (starter 1.2.0)

**Decision:** Anything mechanical is a plain Node script in `scripts/` (`theme`,
`docs`, `new-page`, `new-section`, `seed`, `check`, `report`), run with `npm run`.
Skills call the scripts for the boilerplate and do only the judgment (reading
designs, choosing fields, building sections). `CLAUDE.md` doubles as a human
handbook, so the whole build can be done without Claude.

**Why:** Scripts are deterministic and testable; instructions can be skipped or
misread. Jordan can always work by hand.

**Consequences:** When a skill repeats a mechanical step, move it into a script.
Scripts use Node APIs (`node:fs`, `node:path`) for file work, no Unix-only tools
(no `tar`, `sed`, `cp -r`), no new dependencies, and must run on Windows + Git
Bash. Calling `git`, `npm` or `npx` is fine (through a shell on Windows, as
`new-client` and `bump` do).
