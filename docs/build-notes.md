<!-- build-notes: template. The first build skill that ends a session fills this in and deletes this line. Rules: docs/conventions/session-handoff.md -->
# Build notes

The session handoff (spec 16 B11). Every build skill reads **Pick up here** at
the start and updates this file at the end. Client-specific: never copy it into
the starter.

## Pick up here

<!-- At most 15 lines. Rewritten, not appended, at the end of every session. Skills read only this block (the first 25 lines of the file) plus what their step needs. -->

- **Current step:** not started (runbook A0)
- **Last commit:** none yet
- **Next action:** fill in `docs/build-plan.md` (runbook A0), then `/theme`
- **Needs an answer:** nothing yet

## Current step

<!-- The runbook step and skill in progress, and how far it got (phase, page, section). Replaced each session. -->

Not started.

## Built

<!-- Newest first, one line each: date, what was built, commit hash. Never rewritten. -->

_Nothing yet._

## Decisions

<!-- Newest first: date, the decision, who made it (Jordan / client / Alyssa), where it is written down if anywhere else (a decision record, the build plan). -->

_None yet._

## Open items

<!-- One line each, under its owner. Move an item to Decisions or Built when it's settled, then delete it here. -->

### Jordan

_None._

### Client

_None._

### Alyssa

_None._

## Figma calls used

<!-- One line per session: date, skill, number of Figma MCP calls (by tool). The Dev seat allows about 200 a day. -->

_None yet._

## Next session kickoff

<!-- The one line to paste into a fresh session. Replaced each session. -->

`/theme`
