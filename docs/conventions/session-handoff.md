# Session handoff (`docs/build-notes.md`)

Spec 16 B11 and S13. A client build runs over many sessions (one per task: `/theme`,
`/schema`, a few sections). `docs/build-notes.md` carries what the next session
needs, so a fresh session never re-reads a whole history or the last transcript.
The starter ships the template (first line `build-notes: template`); `new-client`
copies it with every other committed file. Client-specific: never copied back into
the starter, and `/promote` never ports it.

## The file

In this order:

| Section | What it holds | Updated |
|---|---|---|
| **Pick up here** | At most 15 lines: current step, last commit, next action, what needs an answer (and from whom). | Rewritten every session |
| Current step | Runbook step + skill in progress, how far it got (phase, page, section). | Replaced every session |
| Built | Newest first: date, what, commit hash. | Appended |
| Decisions | Newest first: date, decision, who made it, where else it's written (decision record, build plan). | Appended |
| Open items | One line each under **Jordan**, **Client**, **Alyssa**. Settled items move to Decisions or Built. | Edited |
| Figma calls used | One line per session: date, skill, count by tool (the Dev seat allows about 200 a day). | Appended |
| Next session kickoff | The one line to paste into a fresh session. | Replaced every session |

No `<...>` fill-in slots: the template's empty state is "_None yet._", so the
build-plan placeholder scan (`npm run docs`, F17) has nothing to flag and never
reads this file. Guidance lives in HTML comments.

## Start of a skill (targeted reads)

1. `docs/build-notes.md`: **only the Pick up here block** (Read with `limit: 25`;
   the block is at the top). Another section only when the step needs it: grep its
   heading (`## Decisions`, `### Client`) and read that range. Never the whole file.
2. `docs/build-plan.md` (runbook A0): the lines the step needs (`/schema` reads it
   all; `/section` only a Custom item it touches).
3. `docs/figma.json`: the page (and section) the step works on.
4. `docs/schema-plan.md`, when it exists and the step touches schemas, queries or
   sections.

Missing or still the template: say so in one line and carry on (the skill's own
Step 1 decides whether that blocks it). If Pick up here names a different next
action than the skill Jordan typed, say so once and do what Jordan typed.

## End of a skill

1. **Update `docs/build-notes.md`**: rewrite Pick up here (≤15 lines) and Current
   step; append to Built (with the commit hash, or "uncommitted"), Decisions, and
   Figma calls used (count the Figma MCP calls made this session); move settled
   Open items; replace Next session kickoff. Delete the template marker line the
   first time. Never paste Figma data or a transcript into it: point at the store
   (`docs/figma-cache/`) or the file instead.
2. **Context:** say exactly "Check your context indicator: under 150k continue,
   over 150k start a new session." Never estimate your own context usage; Jordan
   reads the indicator. (S13: up to about 200k is fine to finish a phase that's
   nearly done; never start a new phase over 150k.)
3. **Print the kickoff line** (the same text as Next session kickoff), e.g.
   `/section home intro`, so Jordan can paste it into a fresh session.

A skill that stops mid-run for approval (`/theme` Step 2, `/schema` after each
phase) does the end block only when the session ends there: when Jordan says to
stop, or the indicator is over 150k.

## In the starter

The starter's `docs/build-notes.md` stays the template. `/review` in the starter
skips both blocks' file updates (it still asks for the indicator). `/promote`
reads and updates the **client's** notes (what was promoted, the new starter
version), never the starter's.
