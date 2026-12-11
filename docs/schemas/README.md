# docs/schemas/

The shape of every JSON file type in a Latz project: standard JSON Schema
(draft 2020-12). They are the contract: `npm run validate` and `npm run check`
test files against them, render scripts trust them, and the rebuilt Portal
imports them unchanged. Decision 0030; how to add a type:
`docs/conventions/output-formats.md`.

| File | What it is |
|---|---|
| `index.json` | The registry: which file glob is checked against which schema |
| `common.schema.json` | Shared parts: `schemaVersion`, `id`, `status`, `approval`, `audience`, `dateTime`, `date`, and `reviewable` (status + approval + audience for client-facing things) |
| `change-plan.schema.json` | A client change request as a plan (`docs/changes/<date>-<slug>.json`, spec 16 C10): items, questions, risks. Its `id` must equal the file name (`idMatchesFilename` in the registry) |
| `figma.schema.json` | The project's Figma links (`docs/figma.json`, spec 16 B2): file, style guide, design tier, pages (desktop / mobile, sections), shared components. Internal |
| `figma-cache-meta.schema.json` | The `meta.json` beside every saved Figma MCP result in `docs/figma-cache/` (spec 16 B3, B19): tool, node, link, `readAt`, `complete`, how it was saved, files. Written by `npm run figma-save`. Internal |
| `figma-copy.schema.json` | The copy of one saved section (`docs/figma-cache/<node>/copy.json`, spec 16 B6): every text string in its saved `get_design_context` code, verbatim, with a stable id (`<node>-t01`), kind, layer and source line; skipped expressions. Written by `npm run figma-copy`. Internal |
| `schema-plan.schema.json` | The `/schema` analysis (`docs/schema-plan.json`, spec 16 B6, the only source): pages → sections → fields with copy as copy ids + status (final / placeholder / missing / conflict) and image nodes; shared components, collections, settings, decisions (options with local `key`s, recommendation, answer, round) and questions by owner. `check` fails a copy id that isn't in the store. Rendered by `npm run render-schema-plan`. Internal |
| `design-readiness.schema.json` | The design readiness check (`docs/reviews/<date>-design-readiness.json`, spec 16 B24): tier, pages checked, items (check, node, link, problem, fix), manual checks. Written by `npm run design-check`, rendered by `npm run render-design-readiness`. Its `id` must equal the file name. Internal |
| `report.schema.json` | `npm run report -- --json` (spec 16 B10, B12): per page (id = route key's file-safe form, `kind` static / dynamic, route, type or collection, section source) the sections in page order (id = section key) with what exists for each, copy state, traps, summary, and the Tailwind class check. Printed to stdout, never saved, so no registry row; the build page (C7) will read it. Internal |
| `review.schema.json` | `/review`'s findings (`docs/reviews/<date>-review-<scope>.json`, spec 16 B9): changed files, the frames compared (store state + the calls that fill a gap), the three axes (spec, standards, design) with notes, findings (`<axis>-NN` id, severity, file, line, finding, suggestion), merge danger. Written by `npm run review-save`. Its `id` must equal the file name. Internal |
| `tokens-drift.schema.json` | The token drift report (`docs/reviews/<date>-tokens-drift.json`, spec 16 B23): the style guide's Figma variables against `tokens.json`. Items (kind, change, token, Figma name, field, `tokensPath`, both values, `suggested`), and the variables not compared. Written by `npm run tokens-check`; `/theme --check` applies only the items Jordan approves. Its `id` must equal the file name. Internal |
| `tokens.schema.json` | The design tokens (`docs/style-guide/tokens.json`, spec 16 B4, P13): six colour slots, fonts with their source (google, fontshare + slug, local + files, other), radius, added spacing keys, named aspect ratios, one entry per guide type style (size, weight, line height, letter-spacing, `fontStyle`, `textTransform`), aliases. Lengths as Figma gives them (px) or rem. Written by `/theme`, read by `npm run theme`. Internal |
| `examples/` | One valid and one broken example per type, made-up data. `npm run validate -- --examples` checks the valid ones pass and the broken ones fail. Never matched by the registry, so `check` skips them |

`$id` is the bare file name, so `$ref`s between schemas resolve inside this
folder wherever it is copied. Each type pins its `schemaVersion` with `const`;
a change that breaks existing files bumps it.
