# 0030. Output formats: markdown for agents, HTML for people, JSON as the source

**Status:** Accepted (starter 1.8.0, spec 16 S15, S16, B22).

**Decision:**

1. **Markdown is what Claude reads.** Anything Claude takes in as input, above
   all every session: `CLAUDE.md`, `SKILL.md`, `patterns.md`, agent files,
   `docs/build-notes.md`, `docs/decisions/`, `CHANGELOG.md`, project docs.
2. **HTML is what people read.** Anything Jordan, Alyssa or the client reviews
   or decides on.
3. **JSON is the data behind every HTML view**, kept next to it.
4. **A script renders repeating reports** (one per phase, client or section):
   `scripts/render-*.mjs`, zero Claude tokens, never stale. Claude writes HTML by
   hand only for a one-off a person decides on (an option comparison, a planning
   review); that cost is paid once and nothing reads the file back.
5. **Claude never reads an HTML file as input.** No report, guide or rendered
   page goes into Claude's context: the tags fill it.
6. **One source.** When a plan has a markdown view for Claude and an HTML view
   for people, the JSON is the only source and scripts generate both views. Every
   generated file starts with a "GENERATED, edit the JSON" header. Claude edits
   the JSON, never a generated view, so the two can't drift.
7. **Every JSON type has a shape check.** A standard JSON Schema (draft 2020-12)
   in `docs/schemas/`, a registry (`docs/schemas/index.json`) mapping file globs to
   schemas, and a validator (`npm run validate`) that `npm run check` runs on
   every matching file. A bad or missing field fails with the file and the field
   path named.
8. **Portal-ready (S16).** The schemas are the contract the rebuilt Portal
   imports unchanged; HTML is only today's renderer. Every type has
   `schemaVersion` and stable `id`s (never reused, never renumbered). Client-facing
   types also give every item, decision, question and risk a `status`
   (proposed / approved / changed / rejected), an `approval: { by, at, note }`
   (empty until approved) and an `audience` (`internal` / `client`). Dates are ISO
   strings. Until the Portal exists, scripts render static HTML and Jordan's
   approvals are pasted back and written into the JSON; the starter never depends
   on the Portal.

**The exception, spelled out:** the rule is about what goes into Claude's
context. Scripts may read HTML (the CMS guide checks do). Checking the rendered
site with a script or a narrow command (curl and a tag count, axe, screenshots)
is fine: the output is a number or a short list, not a document.

**Why:** markdown is the cheapest format for a model to read and the easiest to
diff; HTML is what people actually open and decide on; a script turning one into
the other costs nothing per run and can't fall out of date. A hand-kept markdown
copy next to an HTML copy drifts the first time one is edited, so there is one
source and both views are made from it. Shape checks catch a missing field when
it is written, not when a renderer or the Portal trips over it. Standard JSON
Schema (not a home-made format) lets the Portal, editors and other tools use the
same files.

**Consequences:**
- `ajv` and `ajv-formats` are devDependencies (no install scripts). Schemas use
  `format: "date-time"` / `"date"`; `unevaluatedProperties: false` keeps
  unknown fields out.
- Ids unique within a file, and a type's cross-references (a risk naming an
  item that exists), are checked in `scripts/lib/validate.mjs`, since JSON
  Schema can't say them.
- A new JSON type is a schema, a registry row, a valid and a broken example in
  `docs/schemas/examples/`, and a render script if people read it
  (`docs/conventions/output-formats.md`).
- A shape change that breaks existing files bumps the type's `schemaVersion` and
  comes with a note on migrating old files.
- `check` adds no line when no registered file exists, so the starter's expected
  result is unchanged.
