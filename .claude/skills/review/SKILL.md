---
name: review
description: Review the current change with three fresh read-only reviewers in parallel (spec, standards, design), against what Jordan asked, the schema plan, the house rules and the stored Figma design. Gathers the evidence as files, saves the findings as JSON in docs/reviews/, shows a short summary. Fixes nothing.
disable-model-invocation: true
argument-hint: "[commit range] [section key | node...]"
---

# /review

A second pair of eyes on the change, three of them. You gather the evidence; the
`reviewer` subagent (`.claude/agents/reviewer.md`, read-only) judges it, once per
axis, each a fresh agent that never sees this conversation. You do not fix
anything in this skill, even something obvious. Works in client projects and in
the starter. Typed by Jordan, never run on your own; Jordan picks what to fix.

`$ARGUMENTS`: an optional git commit range (anything with `..`: `main..HEAD`,
`HEAD~2..HEAD`; empty means the working tree), then optional section keys,
section ids or node ids (the design and spec axes' frames and plan entries). With
no section given, use the section this session's `/section` built, if any.

Figma data comes from the store (`docs/figma-cache/`) only, through
`npm run review-context`; the review never calls Figma (`docs/conventions/figma-store.md`).

## Session start

Targeted reads only (`docs/conventions/session-handoff.md`): the **Pick up here** block of `docs/build-notes.md` (Read with `limit: 25`), plus `docs/build-plan.md`, `docs/figma.json` or `docs/schema-plan.md` only where the change touches them. This is your context, not evidence: never pass it to the reviewers (step 3 adds nothing else). In the starter the file is the template: skip it.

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
5. `npm run review-context -- <section keys or nodes>`, with `--range <range>`
   when `$ARGUMENTS` has one. It empties `.review/` (gitignored) and writes
   `diff.patch` (the diff plus untracked files' text), `plan-<key>.json` per
   section, `context.json` and `context.md` (changed files, frames and what the
   store has for each). The diff is never pasted into a prompt.

If the build output is very long, keep the errors and the last 40 lines.

## 2. Write "what was asked"

The reviewers judge the change against Jordan's words, not yours. From this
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

## 3. Call the three reviewers

In **one message, three Agent calls** (they run in parallel), each with
`subagent_type: reviewer` and one prompt, each part under its own heading:

| Axis | Prompt, in this order |
|---|---|
| spec | `## Axis: spec`, `## What was asked` (step 2), `## Files` (below), `## npm run report`, `## git status --short` |
| standards | `## Axis: standards`, `## Files`, `## npm run build`, `## npm run lint`, `## npm run report`, `## git status --short` |
| design | `## Axis: design`, `## Files` |

`## Files` is the same three lines for every axis: `Context: .review/context.md`,
`Diff: .review/diff.patch`, `Plan entries: .review/plan-*.json (listed in context.md)`.
Raw outputs go each in a code block with its exit code. Add nothing else: no
hints about what to look for, no opinion on the work, never `docs/build-notes.md`.

## 4. Save the findings

Each reviewer answers with one ```json block. Write each reply **verbatim**, the
block exactly as received, to `.review/spec.json`, `.review/standards.json` and
`.review/design.json`. Never edit, merge or reword a reply. Then run:

`npm run review-save -- <scope>`

`<scope>` is lowercase-hyphen: the section key (`01-home-page-hero`), else the
page key, else `working-tree` or the range as a slug (`main-head`). It numbers
the findings (`standards-01`...), adds the changed files and the store gaps from
`context.json`, writes `docs/reviews/<date>-review-<scope>.json`
(`review.schema.json`, internal) and validates it. If it refuses a reply (not
JSON, wrong shape), call that one reviewer again with the same prompt plus one
line: "Your reply must be the ```json block in your instructions." Then save and
rerun. The review file exists already: another scope, or `--force` only if
Jordan says so.

## 5. Show the findings

Print `review-save`'s summary **verbatim** (per axis, one line per finding, the
notes, the store gaps, merge danger) and the file path. Nothing longer: the JSON
is the record. Don't argue with a finding, don't rank it differently, and don't
fix anything.

End with exactly: "Tell me which findings to fix (by id)."

## Session end

Once the findings Jordan picked are fixed (or he says stop), per `docs/conventions/session-handoff.md`:

1. Update `docs/build-notes.md` (client projects only; the starter's stays the template): Pick up here (≤15 lines), Built (the fixes, with the commit hash or "uncommitted"), Open items by owner (findings Jordan deferred, by id and review file), Figma calls used, Next session kickoff.
2. Say: "Check your context indicator: under 150k continue, over 150k start a new session." Never estimate your own context usage; ask Jordan to check the indicator.
3. Print the next-session kickoff line.
