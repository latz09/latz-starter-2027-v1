---
name: review
description: Review the current change with the read-only reviewer subagent, against what Jordan asked, CLAUDE.md and docs/decisions/. Runs build, lint, report and git, hands the raw output to the reviewer, and shows its findings. Fixes nothing.
disable-model-invocation: true
argument-hint: "[commit range]"
---

# /review

A second pair of eyes on the change. You gather the evidence; the `reviewer`
subagent (`.claude/agents/reviewer.md`, read-only) judges it. You do not fix
anything in this skill, even something obvious. Works in client projects and in
the starter. Typed by Jordan, never run on your own; Jordan picks what to fix.

`$ARGUMENTS` is an optional git commit range (`main..HEAD`, `HEAD~2..HEAD`).
Empty means the uncommitted working tree.

Figma data for a design comparison comes from the store (`docs/figma-cache/`) first, Figma only for what's missing; rules in `docs/conventions/figma-store.md`.

## Session start

Targeted reads only (`docs/conventions/session-handoff.md`): the **Pick up here** block of `docs/build-notes.md` (Read with `limit: 25`), plus `docs/build-plan.md`, `docs/figma.json` or `docs/schema-plan.md` only where the change touches them. This is your context, not evidence: never pass it to the reviewer (step 3 adds nothing else). In the starter the file is the template: skip it.

## 1. Run the commands

Run each one and keep its **raw output**. Run each command **exactly as written,
with nothing appended or chained** (no `2>&1`, no `; echo $?`, no `&&`): the
Bash tool already returns stderr and the exit code, and a decorated command no
longer matches the allow rules, so it prompts. Run all of them even if one
fails; a failing build is evidence, not a reason to stop.

1. `npm run build`
2. `npm run lint`
3. `npm run report`
4. `git status --short`
5. `git diff` if `$ARGUMENTS` is empty, otherwise `git diff $ARGUMENTS`.
   Also `git diff --stat` (same range) for the file list.

**Changed files:** the files in the diff, plus every untracked (`??`) file from
`git status --short` when reviewing the working tree. Untracked files are not in
`git diff`: for each one under 300 lines, include its full text after the diff,
headed `--- new file: <path>`; for a larger one, list it and let the reviewer
read it. Expand untracked folders to their files (Glob). Skip `node_modules`,
`.next` and lockfiles.

If the build output is very long, keep the errors and the last 40 lines.

## 2. Write "what was asked"

The reviewer judges the change against Jordan's words, not yours. From this
conversation, quote **verbatim**, in order:

- Jordan's messages that asked for this work (and any later correction or
  answer that changed it).
- The `/schema` analysis Jordan approved, with Jordan's answers to its behavior
  questions, or the `/section <page> <section>` request, if this was one.

Quote; don't paraphrase. Don't describe what was built, don't say what went
well, and don't pre-explain choices. If the request isn't in this conversation
(a fresh session, a commit range from earlier), say exactly that: "The request
is not in this session." Then add the commit messages for the range
(`git log --format=%B <range>`) marked as commit messages, not as the request.

## 3. Call the reviewer

Use the Agent tool with `subagent_type: reviewer` and one prompt containing, in
this order, each under its own heading:

1. `## What was asked` (step 2)
2. `## Changed files` (one path per line, untracked ones marked `(new)`)
3. `## npm run build`, `## npm run lint`, `## npm run report`,
   `## git status --short`, `## git diff` (raw output, each in a code block,
   with its exit code)

Add nothing else: no hints about what to look for, no opinion on the work.

## 4. Show the findings

Print the reviewer's answer **verbatim**, nothing trimmed or reworded. Don't
argue with it, don't rank it differently, and don't fix anything.

End with exactly: "Tell me which findings to fix."

## Session end

Once the findings Jordan picked are fixed (or he says stop), per `docs/conventions/session-handoff.md`:

1. Update `docs/build-notes.md` (client projects only; the starter's stays the template): Pick up here (≤15 lines), Built (the fixes, with the commit hash or "uncommitted"), Open items by owner (findings Jordan deferred), Figma calls used, Next session kickoff.
2. Say: "Check your context indicator: under 150k continue, over 150k start a new session." Never estimate your own context usage; ask Jordan to check the indicator.
3. Print the next-session kickoff line.
