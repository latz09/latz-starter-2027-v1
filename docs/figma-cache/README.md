# Figma store

Saved Figma MCP results, exactly as received (spec 16 B3, B19). Skills read
here first and call Figma only for what isn't here. Rules:
`docs/conventions/figma-store.md`.

| Path | What | Made by |
|---|---|---|
| `raw/<node>.xml` + `raw/<node>.meta.json` | `get_metadata` for a page frame or a Figma page (canvas) | `npm run figma-save` |
| `raw/file.txt` + `raw/file.meta.json` | `get_metadata` with no node: the file's page list | `npm run figma-save` |
| `<node>/` (`01.txt`, `02.txt`..., `meta.json`) | `get_design_context` for one node (called with `excludeScreenshot`) | `npm run figma-save` |
| `<node>/screenshot.png` | `get_screenshot` for the same node, downloaded and added to its `meta.json` | `npm run figma-save -- get_screenshot` |
| `<node>/copy.json` | the node's copy: every text string in its saved code, verbatim, with a stable id (generated) | `npm run figma-copy` |
| `frames/<node>.md` | reading view of a raw file (generated) | `npm run figma-frames` |
| `vars/<node>.txt` + `vars/<node>.meta.json` | `get_variable_defs` for the style guide (Full tier, `/theme`) | `npm run figma-save` |

`<node>` is the node id as a file name: `12:34` → `12-34`, `I12:34;5:6` →
`i12-34-5-6`. Never edit or condense anything here. When a frame changes in
Figma, `npm run figma-refresh -- <page | node>` removes its entries.

Tracked in git: plain text, small, and a new machine or session has it. The
starter ships this README only.
