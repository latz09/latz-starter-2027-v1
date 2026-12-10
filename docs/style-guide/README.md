# docs/style-guide/

The tokens file `/theme` builds from the client's style guide, and the style
guide screenshots when there is no Figma link. `/schema` and `/section` ignore
this folder, so screenshots here are never mistaken for page screenshots.

## What goes here

| File | What it is |
|---|---|
| `tokens.json` | The design system as data (shape: `docs/schemas/tokens.schema.json`; `check` validates it). `/theme` writes it from the Figma style guide (or the screenshots); `npm run theme` reads it. |
| `*.png` (or jpg/webp) | Style guide screenshots: only when the style guide has no Figma link (`styleGuide` in `docs/figma.json`). Any names. |

## The flow

1. `/theme` reads the Figma style guide through the store (`docs/figma-cache/`),
   or the screenshots here, writes `tokens.json` with values exactly as the guide
   gives them (px, %, hex), and pauses so you can check the mapping (and, from
   screenshots, the hexes).
2. `npm run theme -- --dry-run` shows what changes and any Fontshare download;
   `npm run theme` converts units by fixed rules, downloads Fontshare fonts into
   `app/fonts/` (only the weights used, plus `FFL.txt`) and regenerates
   `tailwind.config.js`, `app/globals.css`, `app/layout.js` and
   `data/config/theme.js` from `tokens.json`.
3. Check `localhost:3000/design`.

Without Claude: `npm run theme -- --init` writes a blank `tokens.json`; fill it
in by hand and run `npm run theme`. The shape is in
`docs/schemas/tokens.schema.json`; `.claude/skills/theme/SKILL.md` explains each field.

`tokens.json` is this client's. It is not copied to the starter; `/promote`
strips it.
