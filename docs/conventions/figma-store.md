# Figma store (`docs/figma-cache/`)

Spec 16 B3 + B19, under the accuracy rule: Figma data reaches the project exactly
as the MCP returns it. Claude never retypes, condenses or summarises Figma content
into a file; anything shortened is made by a script with fixed rules, and the full
original stays next to it. Layout of the folder: `docs/figma-cache/README.md`.

## The rules

1. **Store first.** Before a Figma call, look for the entry: `raw/<node>.xml`
   (metadata), `<node>/` (design context, and `copy.json` from `figma-copy`),
   `frames/<node>.md` (reading view).
   Call Figma only for what is missing.
2. **Save every page-level `get_metadata`, every `get_design_context` and every
   `get_screenshot`**, once, with `npm run figma-save` (below). Per page frame (`<Page>-Desktop`,
   `<Page>-Mobile`), or a whole Figma page (canvas) when mapping pages.
3. **Never edit or condense an entry.** Not the raw file, not a block, not
   `meta.json`. A wrong or stale entry is refreshed, never fixed by hand.
4. **Read the reading view, not the raw XML,** for structure:
   `npm run figma-frames -- <node | page>` makes `frames/<node>.md`.
5. **Refresh after Changed.** When Alyssa moves a frame from Ready for dev to
   Changed (runbook A5), `npm run figma-refresh -- <page | node>` before anything
   reads it; the next read goes to Figma and is saved again. On Full, run
   `/theme --check` too (token drift, `npm run tokens-check`). A saved canvas whose
   metadata lists one of the refreshed nodes holds a stale copy, so it goes too
   (its raw file, meta and reading view; printed as a stale canvas).
6. **Missing is not a reason to guess.** If the store lacks something (a symbol's
   children, a card's copy), read Figma fresh or take a screenshot; never
   reconstruct it from other entries.

## Saving exactly

**Figma results are saved only by copying the file Claude Code wrote.** The
starter's `.claude/settings.json` sets `MAX_MCP_OUTPUT_TOKENS` to `200`, so
Claude Code writes almost every result to a file ("Output has been saved to
...tool-results/...txt") instead of showing it inline. Pass that file to
`figma-save` as it is: a JSON array of `{ type, text }` blocks, unwrapped by a
fixed rule (below). A result of one text block is written as the bare text
instead (`get_variable_defs`, seen Dec 10, 2026); `figma-save` takes it whole,
but only under Claude Code's own file name for that tool
(`mcp-figma-<tool>-<id>.txt`). Nothing is retyped.

- **`get_design_context` is always called with `excludeScreenshot: true`.** A
  result that carries an inline image is not written to a file: Claude Code cuts
  it at the cap and drops the image (tested Dec 10, 2026: the home section
  `117:1299` came back cut at ~200 tokens). Without the image the same call came
  back as a file, all 5 blocks.
- **The screenshot is a separate `get_screenshot` call**, saved with
  `figma-save -- get_screenshot` right after it (its URL is short-lived). Save
  the node's design context first: the PNG joins that entry.
- **An inline result is never saved.** If one still arrives inline (or cut), read
  a smaller node (a section frame instead of the page) or report it. The old
  path (a verbatim Write, then `--inline`) is retired; `--inline` stays in the
  script only for results saved that way before 1.8.0.
- **The 200 cap applies to every MCP server** in the project (Figma, the editor's
  diagnostics...), not only Figma: Claude Code has one setting for all of them,
  read at launch. Small results from other servers land as files too; that is
  the price of never retyping a Figma result. Restart Claude Code after changing
  it.

```
npm run figma-save -- get_metadata <node> <source> [--link <url>]
npm run figma-save -- get_metadata file <source>                    (no node: the page list)
npm run figma-save -- get_design_context <node> <source>            (called with excludeScreenshot)
npm run figma-save -- get_screenshot <node> <source>                (right after; the entry above must exist)
npm run figma-save -- get_variable_defs <node> <source>             (Full tier, /theme and /theme --check)
```

Fixed rules in `figma-save`:

- `get_metadata`: one source → `raw/<node>.xml`; text blocks joined with
  nothing between (how Claude Code shows them inline: the tool note follows
  `</frame>` directly). The page list (no node) → `raw/file.txt`: it is plain
  text, not XML.
- `get_design_context`: each text block, in order → `01.txt`, `02.txt`...
- `get_screenshot`: block 1 of the result file is JSON; its `image_url` is the
  URL. It must be `https://www.figma.com/api/mcp/asset/...` (the host the real
  results use; `ASSET_HOST` in `scripts/lib/figma-store.mjs`, shared with
  `figma-asset`), and every redirect hop is checked the same way. The download
  must start with the PNG signature or nothing is written (a content-type other
  than `image/png` only warns). → `<node>/screenshot.png`; the node's
  `meta.json` gets `screenshot: true` and `screenshotAt`, and the PNG is added to
  `files`. Refused when the node has no `get_design_context` entry yet.
- `get_variable_defs`: one source → `vars/<node>.txt` + `vars/<node>.meta.json`;
  text blocks joined with nothing between. The text is a JSON object, name →
  `#RRGGBB` or `Font(family, style, size, weight, lineHeight, letterSpacing)`;
  `npm run tokens-check` compares it with `tokens.json`. `figma-refresh` removes
  it with the node's other entries.
- `meta.json` (`raw/<node>.meta.json`, `<node>/meta.json`): tool, node, link,
  `readAt`, `complete`, `savedFrom` (`file` / `inline` per source), files;
  design-context entries also `screenshot`, `screenshotAt`.
  Schema: `docs/schemas/figma-cache-meta.schema.json`; `check` validates it.
- `--link` defaults to `docs/figma.json` `file` + `?node-id=`.
- An existing entry is never overwritten without `--force`: refresh first.

## Truncation

Claude Code caps MCP output (`MAX_MCP_OUTPUT_TOKENS`, `200` here). Above the cap
it saves a text-only result whole to a file (tested Dec 9, 2026: a
168,732-character canvas came back whole, not cut); a result with an inline image
is cut instead (hence `excludeScreenshot`). If a result **does** show a
truncation notice, or stops mid-tree:

- save it with `--incomplete` (`complete: false`); `figma-save` refuses to save
  metadata as complete when its XML root never closes;
- read that page per section frame instead and save each one;
- never treat a cut result as complete. Its reading view says so in bold.

## The reading view (`npm run figma-frames`)

Fixed rules, no judgment (B3): every node with type, node id, name verbatim,
size and position as written, other attributes verbatim, nesting by indent; only
vector path data left out (counted); a childless node whose own raw entry is in
the store is expanded from it; a subtree repeated identically (apart from node
ids and its own position) is written once and counted under Repeats; empty
containers and symbols / instances without children are flagged (take a
screenshot or read them, never guess); every text layer's name in order (a name,
not always the copy: copy comes from `get_design_context`); any text the tool put
around the XML, verbatim. Same raw file, same view, byte for byte.

## Copy (`npm run figma-copy`, B6)

Metadata gives layer names, not copy (the B3 finding); copy exists only in
`get_design_context`. So the `/schema` analysis saves each section's design
context (`excludeScreenshot`, one call per section) and runs
`npm run figma-copy -- <node | page key>`, which writes
`docs/figma-cache/<node>/copy.json` (`figma-copy.schema.json`) by fixed rules
(`scripts/lib/figma-copy.mjs`), no judgment:

1. **Code blocks only:** a saved `NN.txt` with a `return` followed by a JSX tag.
   Tool notes (one quotes `data-node-id="1:2"`) and style lists are skipped and
   listed under `notCode`.
2. **Inside the returned JSX only**, in document order: every **text** run (JSX's
   own rule: lines trimmed at their inner edges, empty lines dropped, joined with
   one space; `&amp;`-style entities decoded), every **literal** child (`{"..."}`,
   `{'...'}`, `` {`...`} `` with no `${}`), every non-empty **attr** `alt`,
   `placeholder`, `title`, `aria-label`, and every string **prop** on a component
   tag (capitalised), except `className`, `class`, `style`, `key`, `id`, `src`,
   `href`, `srcSet`, `role`, `data-*`, `aria-*`.
3. **Verbatim:** surrounding whitespace trimmed, nothing else. An empty string is
   dropped. Any other child expression (`{label}`, a `${}` template) is not copy:
   it goes under `skipped` with its line, never guessed.
4. Each string: `id` `<node file key>-t01`, `-t02`... (two digits, `t100` on;
   never re-padded), `kind`, `text`, `layer` (nearest `data-node-id`),
   `layerName` (its `data-name`), `prop` for attr / prop, `file` and `line`.
5. The file starts with a `_generated` note (command, source). Same blocks, same
   file, byte for byte; rerunning is always safe.

`docs/schema-plan.json` refers to copy by these ids, never by retyped text, and
`npm run render-schema-plan` resolves them into `docs/schema-plan.md`;
`npm run seed-copy` writes them into `docs/seed/` the same way (`--check` fails
any seed value that no longer equals its string here).
`check` (through the validator) fails a plan whose copy id isn't in the store.
`figma-refresh` removes `copy.json` with the node's folder, and `figma-save --force`
on a design context removes the old one; rerun `figma-copy` after either.

## Mapping frames to pages (`npm run figma-map`, A5.1)

A script, no Claude tokens: it reads `raw/file.txt` and every saved canvas (a
`get_metadata` result whose root is a `<canvas>`; `--canvas <node>` for one) and
proposes `docs/figma.json` `pages`. Fixed rules (`scripts/lib/figma-map.mjs`); it
never makes a match they don't:

1. Only top-level `frame`s that aren't hidden are candidates. Anything else on
   the canvas (a rectangle, a hidden frame) is unmatched.
2. **Suffix**, case-insensitive: `<base>` + ` - `, `-`, ` ` or nothing + `Desktop`
   or `Mobile` (`Services - Desktop`, `Services Mobile`, `ServicesDesktop`,
   `services-desktop`). Only `<base>-Desktop` / `<base>-Mobile` written exactly
   so is `exact`; every other form is `loose`.
3. **Page key** from the base (after the suffix is stripped): `slugify`
   (lowercase, spaces and other non-letters → hyphens: `About Us` → `about-us`).
   **Home is an exact list:** only `Home` and `Homepage` (case-insensitive) map
   to `home`. A home look-alike that isn't on it (a base that slugifies to
   `home-page`, `landing` or `landing-page`: `Home Page`, `Landing`,
   `Landing Page`) goes to unmatched, so it is renamed or mapped by hand.
4. **Pairs** per key: one Desktop + at most one Mobile. A frame with **no suffix**
   counts as the desktop only when its key has a Mobile frame and no Desktop
   frame (`Contact` + `Contact-Mobile`; rule `no-suffix`).
5. **Unmatched**, with the reason: no suffix and no Mobile partner (strays like
   `Frame 7`, the style guide, variants like `Blog detail-WithImage`), a home
   look-alike (`Landing-Desktop`), a Mobile
   with no desktop, more than one Desktop or Mobile for a key, a no-suffix frame
   beside a Desktop one.
6. **Build plan:** when `docs/build-plan.md` lists pages, a pair whose key isn't
   in the list goes to unmatched, and plan pages with no pair are listed.

It prints the proposal and the unmatched list; Jordan confirms and maps the
unmatched by hand. `--write` (after that OK) fills `file` (from `figma.json` or
the store's meta link), `pages`, `tier` (`--tier`, else `figma.json`, else the
build plan) and `styleGuide` (`--style-guide <link | node>`, else `figma.json`),
drops `_template`, and validates the result (left unchanged if it fails). It
refuses a filled `figma.json` (no `_template`, or pages listed) without `--force`.
A `loose` or `no-suffix` match still shows up in `npm run design-check` as a
rename for Alyssa.

## Design readiness (`npm run design-check`, A5.1)

Runs on `docs/figma.json` and the saved metadata only (each page frame from its
own raw entry or a saved canvas; it refuses while one is missing). Checks against
the `tier`: Essentials (frame names and pairs, a mobile frame per page, section
frames with Figma's default names such as `Frame 114`, stray top-level frames on
a canvas holding the pages (the style guide excepted), build-plan pages against
`figma.json`); Full adds default-named image and icon layers and identical plain
frames repeated where a component would do. What metadata can't show (Ready for
dev, final frames on one page, button styles, mobile text sizes; on Full also
variable bindings, auto layout, focus and error states) is a manual check, never
guessed. Output: `docs/reviews/<date>-design-readiness.json`
(`design-readiness.schema.json`) and its HTML for Alyssa.

## In git

The store is tracked in client repos: text, small (a home page frame ~2 KB, a
whole canvas ~150 KB, a section's design context ~15 KB with its screenshot), and
a new machine or session has it. The starter ships `docs/figma-cache/README.md`
only; test data from a real client is never committed to the starter.
`.gitattributes` marks `docs/figma-cache/**` as `-text`, so git never converts
line endings there (Windows `autocrlf` would otherwise change the bytes on
checkout).
