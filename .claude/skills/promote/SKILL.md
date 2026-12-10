---
name: promote
description: Take a fix from a client repo and apply a generic version to the local starter clone (added as a second working folder). Never commits or pushes.
disable-model-invocation: true
argument-hint: "[commit hash or description of the fix]"
---

# /promote

Moves a fix from this client repo into the starter so the next client does not rediscover it. Run it from the client project with the starter added as a second working folder. The VS Code panel has no `/add-dir`, so add the starter with a **personal, uncommitted** settings file in the client:

`.claude/settings.local.json`
```json
{ "permissions": { "additionalDirectories": ["C:/LatzWebDesign/CODE/Client-Code/latz-v2/latz-starter"] } }
```
then Reload Window and reopen the panel. Use the starter's full path: clients don't sit next to the starter (they live in `<LATZ_CLIENTS_DIR>/<year>/<client-slug>`), so a relative path won't find it. (Don't put this in the shared `settings.json`; don't commit `settings.local.json`.) Remove it again after promoting, so ordinary client sessions can't edit the starter.

You are the only thing allowed to edit the starter. You never commit or push in either repo. You never touch any other client project.

## Session start

Targeted reads only (`docs/conventions/session-handoff.md`): the **Pick up here** block of the **client's** `docs/build-notes.md` (Read with `limit: 25`), and its `### Jordan` open items for a "Run /promote for" line. The starter's `docs/build-notes.md` is the template: never fill it in, never port a client's notes to it.

## 1. Find both repos

- The **client** is the current working directory. Its `package.json` has `latzStarter: { version, commit }`: the starter version it began from.
- The **starter** is the additional working directory whose `package.json` `name` is `latz-starter`. If none is added, stop and say: "Add the starter with `.claude/settings.local.json` → `permissions.additionalDirectories: ['C:/LatzWebDesign/CODE/Client-Code/latz-v2/latz-starter']`, then Reload Window." If the current directory is itself the starter, stop: promote runs from a client.
- Read `CHANGELOG.md` and `package.json` in the starter, and check whether the starter's tree has uncommitted work (`git status --short` in the starter). If it does, tell Jordan which files, and keep your changes separate from his.

## 2. Identify the fix

`$ARGUMENTS` is a commit hash or a description. If empty, run `git log --oneline -15` and `git status --short` in the client, show them, and ask which change to promote. Read the actual diff (`git show <hash>` or `git diff`). Use a diff, not memory.

Check the starter first: is the fix already there (compare the starter file to the client's, read the CHANGELOG since `latzStarter.version`)? If so, say so and stop.

## 3. Make it generic

- Port only what is a **starter-level** fix: bugs, missing guards, better defaults, new reusable patterns, rule or lesson for `CLAUDE.md`. If it is client design or content (colors, copy, a custom section, a client-only schema), say it does not belong in the starter and stop.
- Strip client-specific values: names, domains, colors, copy, IDs, emails, URLs, `IMAGE_PRESETS` entries, `docs/` content, the CLAUDE.md "Client project" section. Replace with the starter's placeholders.
- Apply the change to the starter's matching file. The starter's file may differ from the client's (the client was themed or edited), so write the starter's version, do not copy the client's file over it. Keep the starter's conventions (`CLAUDE.md`).
- If the fix is a rule or lesson, add a line in the right skill or `docs/conventions` file; CLAUDE.md gets at most one pointer line (growth rule). Do not touch its "Client project" section.
- If it affects how a skill works (`/theme`, `/schema`, `/section`, `/review`, `/retro`, `/promote`), update that skill in the starter.
- House rules from `/retro` come in these forms; port each to the matching starter file:
  - **Lint rule:** add it to the starter's `eslint.config.mjs` (built-in rules only), then confirm `npm run lint` flags nothing in the starter.
  - **Script check:** port it to `scripts/report.mjs` / `scripts/lib/report.mjs` or `scripts/check.mjs`, run the script in the starter, and say what it printed.
  - **Reviewer item:** one line in the Standards list of `.claude/agents/reviewer.md`.
  - **Rule line:** as above, in the right skill or `docs/conventions` file; CLAUDE.md gets at most one pointer line (growth rule).
  - **Decision record:** a client record (`0100+`) becomes the next free `00xx` in the starter's `docs/decisions/`: renumber the file and its heading, strip client values, set Status to `Accepted (starter <new version>)`, and add it to the index in `docs/decisions/README.md`. Leave the client's own copy alone.
  - **Permission rule** (`.claude/settings.json`): copy the rule, with its PowerShell twin, into the same list in the starter.

## 4. Verify in the starter

The lint hook doesn't run on starter files (it only lints files inside the
client), so `npm run lint` here is the only lint the starter edits get.

Run `npm run build` and `npm run lint` in the starter folder. It must build with no Sanity project ID (that is how the starter runs). If `node_modules` is missing there, tell Jordan to run `npm ci` in the starter and stop. Fix what your change broke.

## 5. Version and changelog

Run the bump script **in the starter folder** (it is starter-only):

```
npm run bump -- patch "<generic one-line description>. Found in <client folder name>." [--section Fixed]
```

- Use `patch` for a fix, `minor` for a new feature (ask Jordan first), `major`
  for anything that breaks existing client code. `--section` is the CHANGELOG
  subsection (default `Fixed`; use `Added` for a feature).
- The script bumps `package.json` + `package-lock.json` and adds a dated
  CHANGELOG entry. If an earlier promote in the same session already bumped the
  version (uncommitted), it **appends** your line to that entry instead of
  bumping again. It never commits.
- Don't run `npm install` to change the lockfile unless the fix is a dependency change.

## 6. Report

Say what changed in the starter (files), the new version, and anything in the client that should be updated too (that is a separate step, one project at a time: do not do it here). Tell Jordan to review with `git diff` in the starter, then commit and push it himself. Never run `git commit` or `git push`.

## Session end

Per `docs/conventions/session-handoff.md`, in the **client** only:

1. Update the client's `docs/build-notes.md`: Pick up here (≤15 lines), Decisions ("promoted to the starter as <version>: <one line>"), remove the promoted item from Open items → Jordan, Next session kickoff.
2. Say: "Check your context indicator: under 150k continue, over 150k start a new session." Never estimate your own context usage; ask Jordan to check the indicator.
3. Print the next-session kickoff line.
