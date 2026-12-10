# Figma store (`docs/figma-cache/`)

Spec 16 B3 + B19, under the accuracy rule: Figma data reaches the project exactly
as the MCP returns it. Claude never retypes, condenses or summarises Figma content
into a file; anything shortened is made by a script with fixed rules, and the full
original stays next to it. Layout of the folder: `docs/figma-cache/README.md`.

## The rules

1. **Store first.** Before a Figma call, look for the entry: `raw/<node>.xml`
   (metadata), `<node>/` (design context), `frames/<node>.md` (reading view).
   Call Figma only for what is missing.
2. **Save every page-level `get_metadata` and every `get_design_context`**, once,
   with `npm run figma-save` (below). Per page frame (`<Page>-Desktop`,
   `<Page>-Mobile`), or a whole Figma page (canvas) when mapping pages.
3. **Never edit or condense an entry.** Not the raw file, not a block, not
   `meta.json`. A wrong or stale entry is refreshed, never fixed by hand.
4. **Read the reading view, not the raw XML,** for structure:
   `npm run figma-frames -- <node | page>` makes `frames/<node>.md`.
5. **Refresh after Changed.** When Alyssa moves a frame from Ready for dev to
   Changed (runbook A5), `npm run figma-refresh -- <page | node>` before anything
   reads it; the next read goes to Figma and is saved again.
6. **Missing is not a reason to guess.** If the store lacks something (a symbol's
   children, a card's copy), read Figma fresh or take a screenshot; never
   reconstruct it from other entries.

## Saving exactly

Use the most exact path available, and say which one in the STOP report:

- **Claude Code wrote the result to a file** (a large result: "Output has been
  saved to ...tool-results/...txt"). Pass that file to `figma-save` as it is.
  The file is a JSON array of `{ type, text }` blocks; `figma-save` unwraps it
  by a fixed rule (below). Nothing is retyped.
- **The result came inline.** Save it with **one verbatim Write** to the
  scratchpad (one Write per text block, in order), never edited afterwards,
  then `figma-save --inline` copies it in. A screenshot Claude Code saved as a
  PNG (`[Image: source: ...png]`) is passed as a file.

```
npm run figma-save -- get_metadata <node> <source> [--inline] [--link <url>]
npm run figma-save -- get_metadata file <source> --inline          (no node: the page list)
npm run figma-save -- get_design_context <node> <src1> <src2>... <screenshot.png> [--inline]
```

Fixed rules in `figma-save`:

- `get_metadata`: one source → `raw/<node>.xml`; text blocks joined with
  nothing between (how Claude Code shows them inline: the tool note follows
  `</frame>` directly). The page list (no node) → `raw/file.txt`: it is plain
  text, not XML.
- `get_design_context`: each text block, in order → `01.txt`, `02.txt`...;
  each image → `screenshot.png` (`screenshot-2.png`...).
- `meta.json` (`raw/<node>.meta.json`, `<node>/meta.json`): tool, node, link,
  `readAt`, `complete`, `savedFrom` (`file` / `inline` per source), files.
  Schema: `docs/schemas/figma-cache-meta.schema.json`; `check` validates it.
- `--link` defaults to `docs/figma.json` `file` + `?node-id=`.
- An existing entry is never overwritten without `--force`: refresh first.

## Truncation

Claude Code caps MCP output (`MAX_MCP_OUTPUT_TOKENS`). Above the cap it usually
saves the whole result to a file instead (tested Dec 9, 2026: a 168,732-character
canvas came back whole, not cut). If a result **does** show a truncation notice,
or stops mid-tree:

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

## In git

The store is tracked in client repos: text, small (a home page frame ~2 KB, a
whole canvas ~150 KB, a section's design context ~15 KB with its screenshot), and
a new machine or session has it. The starter ships `docs/figma-cache/README.md`
only; test data from a real client is never committed to the starter.
`.gitattributes` marks `docs/figma-cache/**` as `-text`, so git never converts
line endings there (Windows `autocrlf` would otherwise change the bytes on
checkout).
