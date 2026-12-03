# 0010. The starter changes only through `/promote`

**Status:** Accepted (starter 1.2.0)

**Decision:** The starter (`package.json` name `latz-starter`) is edited only by
`/promote`, which ports a fix found in a client generically and bumps the version.
The one exception is a release build (like 1.2.0–1.4.0), done on a branch on
Jordan's explicit instruction. Fixes flow from client to starter, never silently.
Add the starter folder to a client session (`.claude/settings.local.json`) only
while running `/promote`, and remove it afterwards.

**Why:** Every client starts from the starter. A quiet edit there is a quiet edit
to every future client.

**Consequences:** In a normal session, never edit or commit in the starter, even
for an obvious bug: note it and promote it. `/theme`, `/schema`, `/section`, `/retro`
and the file-writing scripts (`theme`, `new-page`, `new-section`, `remove-page`,
`seed`) refuse to run in the starter.
