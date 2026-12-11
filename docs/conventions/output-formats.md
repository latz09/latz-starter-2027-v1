# Output formats, JSON schemas, render scripts

The rule (decision 0030): **agents read markdown, people read HTML, data is JSON,
scripts render the views.** This file is the working form: what to write, where,
and how to add a type.

## Which format

| You are making | Write | Never |
|---|---|---|
| Something Claude reads later (skill, convention, decision, build notes) | Markdown | HTML |
| Something a person reviews or decides on that **repeats** (per phase, client, section, change request) | JSON + a render script that makes the HTML (and a markdown view if Claude needs one) | Hand-written HTML, or a hand-kept markdown copy |
| A **one-off** a person decides on (an option comparison, a planning review) | HTML by hand, once | Reading it back |
| Data a script or the Portal reads | JSON with a schema | JSON with no schema |

- **Claude never reads an HTML file as input.** Read the JSON (or the markdown
  view) instead. If neither exists, that is a missing render, not a reason to read
  the HTML.
- **Allowed:** scripts may read HTML (the CMS guide checks do); checking the
  rendered site with a script or narrow command (curl + a tag count, axe,
  screenshots) is fine. The rule is about what goes into Claude's context.
- **Edit the JSON, never a generated view.** A generated file starts with
  `<!-- GENERATED, edit the JSON: ... -->`. Change the JSON, rerun the render
  script.

## Every JSON type

- **A schema** in `docs/schemas/<type>.schema.json`: standard JSON Schema draft
  2020-12, `$id` = the file name, shared parts from `common.schema.json` by `$ref`.
- **A registry row** in `docs/schemas/index.json`: `type`, the file `glob`
  (repo-relative), `schema`, `audience` (`internal` / `client`), the spec row.
  Optional `"idMatchesFilename": true`: the file's top-level `id` must equal its
  file name without `.json` (change plans: `<yyyy-mm-dd>-<slug>.json` ↔ `id`).
  The error names the file, the `id` and the expected value. For an example the
  name to match is the part after `<type>.<label>.`
  (`change-plan.broken-id.2026-01-15-x.json` → `2026-01-15-x`); an example
  without one (`<type>.valid.json`) isn't checked.
- **Portal-ready fields (S16):**
  - every type: `schemaVersion` (pinned with `const`; a breaking change bumps it)
    and a stable `id` on every item, decision, question and risk (`common` `id`
    pattern, kebab-case; never reused, never renumbered: a rejected item keeps
    its id and its `status` becomes `rejected`)
  - client-facing types also: `status` (`proposed` / `approved` / `changed` /
    `rejected`), `approval: { by, at, note }` (`{}` until approved; `by` and `at`
    required once approved), `audience` (`internal` / `client`) on each item.
    Use `allOf: [{ "$ref": "common.schema.json#/$defs/reviewable" }]` with
    `unevaluatedProperties: false`.
  - dates: `common.schema.json#/$defs/dateTime` (`2026-12-09T14:30:00Z`) or
    `#/$defs/date` (`2026-12-09`).
- **Two examples** in `docs/schemas/examples/`: `<type>.valid.json` (must pass)
  and `<type>.broken.json` (must fail, one planted mistake per rule worth
  testing). Made-up names only, never a real client's data.
- **Cross-references** JSON Schema can't express (an `itemId` that must exist)
  go in `TYPE_CHECKS` in `scripts/lib/validate.mjs`; each gets the data and
  `{ root, rel }`, so a check may read another file (the schema plan's copy ids
  against the store; for an example, against the valid examples next to it).
  Ids unique per file are checked for every type: a key that only has to be
  unique inside its list (a decision's option) is named `key`, not `id`.

## The validator

- `npm run validate`: every file a registry glob matches.
- `npm run validate -- <file>`: one file (`--schema <type>` if the registry
  doesn't cover it).
- `npm run validate -- --examples`: the schema self-test (valid pass, broken fail).
- `npm run check` runs the same validation on every registered file (a blocker
  per bad file, id `json-shape:<file>`). No registered file, no line. A
  template the starter ships (`docs/figma.json`) must pass its own schema, so
  the starter's expected result doesn't change.
- Errors read `<file>: <field path> <problem>`, e.g.
  `docs/changes/2026-01-15-x.json: items[1].type must be one of: content, ...`.

## Render scripts

- One per type that people read: `scripts/render-<type>.mjs`, an npm script
  `render-<type>`, a row in `docs/conventions/scripts.md` and the HANDBOOK
  scripts table.
- It validates the JSON first (`validateFile` from `scripts/lib/validate.mjs`)
  and refuses to render a file that fails.
- It writes every view with `writeGenerated()` from `scripts/lib/render.mjs`,
  which puts the generated header first (after `<!doctype html>` in HTML).
  Escape every string from the JSON with `escapeHtml()`.
- Views sit next to the JSON with the same base name (`x.json` → `x.md`,
  `x.html`). A client view leaves out everything with `audience: "internal"`.
- Plain Node (`node:fs`, `node:path`), no template engine.

## Adding a type, in order

1. Schema + registry row + the two examples.
2. `npm run validate -- --examples` passes.
3. Any cross-reference in `TYPE_CHECKS`.
4. The render script, if people read it.
5. Docs: this file's list below, `docs/schemas/README.md`, `docs/README.md`
   when it adds a `docs/` folder, CHANGELOG.

## Types so far

| Type | Files | Schema | Audience | Spec |
|---|---|---|---|---|
| change-plan | `docs/changes/<date>-<slug>.json` (`id` = file name) | `change-plan.schema.json` | client | C10 |
| figma | `docs/figma.json` (ships as a template, `_template` marker) | `figma.schema.json` | internal | B2 |
| figma-cache-meta | `docs/figma-cache/raw/<node>.meta.json`, `docs/figma-cache/<node>/meta.json`, `docs/figma-cache/vars/<node>.meta.json` (written by `figma-save`) | `figma-cache-meta.schema.json` | internal | B3, B19 |
| figma-copy | `docs/figma-cache/<node>/copy.json` (written by `figma-copy`; `id` = the node's file key, string ids `<id>-tNN`) | `figma-copy.schema.json` | internal | B6 |
| schema-plan | `docs/schema-plan.json` (written by the `/schema` analysis; markdown view `docs/schema-plan.md` by `render-schema-plan`, copy ids resolved; cross-checks: copy ids exist in the store, every id reference names something in the plan, a recommendation is one of its options) | `schema-plan.schema.json` | internal | B6 |
| tokens | `docs/style-guide/tokens.json` (written by `/theme`, read by `npm run theme`, which validates it first) | `tokens.schema.json` | internal | B4, P13 |
| design-readiness | `docs/reviews/<date>-design-readiness.json` (`id` = file name; written by `design-check`, view by `render-design-readiness`) | `design-readiness.schema.json` | internal | B24 |
| review | `docs/reviews/<date>-review-<scope>.json` (`id` = file name; written by `review-save` from the reviewers' replies; no HTML view until C7, `/review` prints the summary; glob `*-review-*` keeps it off the other reports) | `review.schema.json` | internal | B9 |
| tokens-drift | `docs/reviews/<date>-tokens-drift.json` (`id` = file name; written by `tokens-check`, no HTML view: `/theme --check` shows it to Jordan) | `tokens-drift.schema.json` | internal | B23 |
