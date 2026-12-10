---
name: retro
description: Client projects only. At the end of a session, turn Jordan's corrections into lasting rules so the same mistake doesn't come back. Classifies each correction (design taste, client decision, house rule, one-off), proposes where it goes, and writes only what Jordan approves, only in this client.
disable-model-invocation: true
argument-hint: "[optional: what to look at]"
---

# /retro

End-of-session check. Every correction Jordan made this session either becomes a
lasting rule in the right place or is let go on purpose. The point is that the
same mistake doesn't happen again on this client, or on the next one. Typed by
Jordan at the end of a session, never run on your own.

`$ARGUMENTS` optionally narrows what to look at ("the hero", "the /review
findings"). Empty means the whole session.

## Guard

Read `package.json`. If `name` is `latz-starter`, stop and say: "/retro runs in
client projects. Starter changes go through /promote." Do nothing else.

## Session start

Targeted reads only (`docs/conventions/session-handoff.md`): the **Pick up here**
block of `docs/build-notes.md` (Read with `limit: 25`) and its `## Decisions`
section (grep the heading, read that range), so a correction already recorded as
a client decision isn't proposed twice. Nothing else from `docs/` unless a
correction needs it.

## 1. Collect

Go through this session, top to bottom, and list every time Jordan:

- corrected something you did or said,
- chose a `/review` finding to fix ("fix 1 and 3": each chosen finding counts),
- made you redo or undo something, or rejected a proposal.

For each one, **quote Jordan's words verbatim**. If the same correction came up
more than once, quote each time and count it. Skip everything Jordan accepted
without comment: silence is not a correction. Don't invent corrections from your
own second thoughts.

If there are none, say "No corrections this session, nothing to keep." and stop.

## 2. Classify

Each correction gets exactly one class. This is the core of the skill: getting
the class right decides whether a rule lands on one client or on every client.

| Class | What it is | Where it may go |
|---|---|---|
| **Design taste** | Spacing, sizes, colors, fonts, layout, how something looks, animation feel: anything that comes from the Figma design. | **This client only.** If it will matter again on this client: a line in this client's `CLAUDE.md` "Client project" section, or a client decision record (`docs/decisions/0100+`). Otherwise nothing. **Never a starter candidate**, even if Jordan said it five times: every client's Figma is different. |
| **Client decision** | Behavior, content structure, what is in the CMS for this client (what's a collection, what's filtered, who edits what). | A client decision record, `docs/decisions/0100+` (format in `docs/decisions/README.md`), added to the index there. |
| **House rule** | How Jordan builds every site: code conventions, data patterns, component usage, accessibility, SEO, workflow. | A **starter candidate.** Applied here now, then promoted (step 4). |
| **One-off** | A normal mistake with no pattern behind it. | Nothing. Say so. |

Rules for classifying:

- **A house rule needs evidence:** the same correction at least twice this
  session, or Jordan explicitly saying "always", "never", "every client", "every
  site", or the like. One correction alone, without that, is a one-off (or
  design taste, if it's about looks). Say which evidence you're relying on.
- **When unsure whether something is design taste or a house rule, ask Jordan.
  Never guess toward the starter.** Put it in the table with class `? taste or
  house rule` and the question you need answered. A question about how a thing
  looks, phrased as a habit ("headings are always too big"), is still taste
  until Jordan says it's every client.
- A design-taste item that names a token or class (`bg-accent`, `gap-4`) is
  still design taste. The token is the client's Figma talking.

### Pick the form (house rules only)

Use the **strongest form that actually works**, in this order. Stop at the first
one that can catch the mistake:

1. **Lint rule** in `eslint.config.mjs`, using ESLint's built-in rules only
   (`no-restricted-syntax` with an AST selector, `no-restricted-imports`). No new
   dependencies, no plugins. The post-edit hook then catches it on every edit.
   Only if a selector can match the mistake without flagging correct code.
2. **Script check**: a check in `npm run report` (`scripts/report.mjs`) or
   `npm run check` (`scripts/check.mjs`). For things that span files (a page vs
   its query, a seed file vs a schema).
3. **Reviewer checklist item**: one line in the Standards list of
   `.claude/agents/reviewer.md`. For judgment calls a script can't make.
4. **Rule line** in the right skill or `docs/conventions` file; CLAUDE.md gets
   at most one pointer line (growth rule). Never in "Client project".
5. **Decision record**, when the rule is a choice with a reason that someone
   might later want to undo.

Say in one phrase why you didn't pick a stronger form ("a selector can't tell a
CMS string from a literal one").

## 3. Propose. Write nothing yet.

Show one table, one row per correction:

| # | Correction (Jordan's words) | Times | Class | Proposed form | Where it goes |
|---|---|---|---|---|---|

Then, under it, for every lint rule or script check: the exact snippet you would
add. For a `?` row: the question.

End with: "Approve by number (e.g. 1, 3), change any, or answer the questions."
**Stop and wait.** Jordan approves item by item. An item not approved is not
written.

## 4. Apply what Jordan approved, only in this client

- Write each approved item in **this client project only**. `/retro` never
  edits the starter, even if it's open as a second folder.
- For a lint rule: add it to this client's `eslint.config.mjs`, then run
  `npm run lint` and confirm it flags no existing correct code. If it does,
  narrow the selector or drop to the next form and tell Jordan.
- For a script check: add it, run the script, show its output.
- For a client decision record: next free number from `0100`, add it to the
  index in `docs/decisions/README.md`.
- Run `npm run build` and `npm run lint` at the end. Fix what your changes broke.

For every approved **house rule**, after applying it here, list it under
**"Run /promote for these"** with one line each: what the rule is and which file
it lives in. `/promote` takes it to the starter generically (it strips client
values).

## 5. Report

End with what was written and where: file path and a one-line summary per item,
then the "Run /promote for these" list (or "None"). Don't commit.

## Session end

Per `docs/conventions/session-handoff.md`:

1. Update `docs/build-notes.md`: Pick up here (≤15 lines), Decisions (each
   approved design-taste or client-decision item, one line, with where it was
   written), Open items → Jordan ("Run /promote for: ..." when that list isn't
   empty), Next session kickoff.
2. Say: "Check your context indicator: under 150k continue, over 150k start a new
   session." Never estimate your own context usage; ask Jordan to check the indicator.
3. Print the next-session kickoff line.
