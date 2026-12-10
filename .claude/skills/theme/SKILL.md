---
name: theme
description: Client projects only. Read the Figma style guide (through the Figma store; screenshots in docs/style-guide/ as the fallback) into tokens.json, pause for review, run the theme script (fonts, spacing, heading classes), then style the button variants in buttonStyles.js from the guide's buttons and pause again. --check (Full tier) compares the style guide's Figma variables with tokens.json and applies only the drift Jordan approves.
disable-model-invocation: true
argument-hint: "[--check]"
---

# /theme

Turns the client's brand style guide into the project's themed foundation: the
colors, type scale, fonts, radius, added spacing keys and aspect ratios in
`tailwind.config.js`, `app/globals.css` and `app/layout.js`, the `/design`
preview, and the button styles in `components/ui/buttonStyles.js` (decision
0026). This is **step one** for every client (runbook A5.2), before `/schema` and
`/section`. Follow `CLAUDE.md` for conventions; button and component rules are in
`.claude/skills/section/components.md`.

The split: **you** (judgment) read the style guide and decide the slot mapping,
the class-to-style mapping, aliases, the font source and which sizes repeat,
writing them into `docs/style-guide/tokens.json` (shape:
`docs/schemas/tokens.schema.json`). The **script** (`npm run theme`) validates it,
converts units by fixed rules, fetches Fontshare fonts and regenerates the four
files. Without Claude, Jordan runs `npm run theme -- --init`, fills the JSON by
hand, and runs `npm run theme`. The buttons are judgment only (no script): you
restyle the variants in `components/ui/buttonStyles.js` to match the guide.

## Guard

Read `package.json`. If `name` is `latz-starter`, stop and say: "/theme is for
client projects. This is the starter, and only /promote edits it." Do nothing else.

## Session start

Targeted reads only (`docs/conventions/session-handoff.md`): the **Pick up here**
block of `docs/build-notes.md` (Read with `limit: 25`), the `Design tier` line of
`docs/build-plan.md`, and `styleGuide` in `docs/figma.json`. Missing or still a
template: say so in one line and carry on.

## Figma rules (folded in from Figma's own skill)

Figma's official design-to-code skill (`skills/figma-design-to-code/SKILL.md` in
the `figma/mcp-server-guide` repo, formerly `figma-implement-design`; read Dec 10,
2026, folder last changed Dec 2, 2026 in `ab3170b`) is not loaded
(`docs/conventions/figma.md`). The rules from it that apply to a theme, in our words:

1. **Values come from data, never from a picture.** Hexes, sizes, weights, line
   heights, letter-spacing and case come from `get_design_context` (and
   `get_variable_defs` on Full) as saved in the store. A screenshot is the visual
   check, never the source of a value.
2. **A sparse or cut result is not filled in.** If the style guide comes back
   thin (only a few layers, a truncation notice), read its child frames
   (colours, type, buttons) one by one and save each; never guess what's missing
   from the screenshot.
3. **The returned code is a reference, not code to paste.** It is React +
   Tailwind with absolute values; translate it into the six slots, the type
   classes and the scale. Never copy its classes or arbitrary values.
4. **Reuse the project's system first.** Map onto the existing slots, classes,
   radius keys and spacing steps; add a token only when the existing ones can't
   express the design (an added spacing key, a named aspect ratio, a guide style
   with no starter class).
5. **Assets come down one way.** The guide's arrow (or any icon) through
   `npm run figma-asset -- <url> <path>`; never a temporary Figma asset URL left
   in code, never another download tool.
6. **Check only what you built.** At the end, compare `/design` with the style
   guide; note anything outside the theme that looks off and leave it alone.

The server also asks for `create_session` first (allowed: call it once per
session with the file key and pass its `sessionId` on) and `send_feedback`
(denied: put the correction in the STOP report or `docs/build-notes.md`
instead). No motion rules here: motion is built per project (Jordan, Dec 9, 2026).

## /theme --check: token drift (Full tier only)

With `--check`, do only this, then stop (spec 16 B23). Runbook A5: run it before
`/section` on a page marked Changed in Figma.

1. **Tier:** `tier` in `docs/figma.json`. Not `full`: say "Token drift check is
   Full tier only; this project is Essentials." and stop.
2. **Read the variables fresh:** `get_variable_defs` on the `styleGuide` node,
   saved from the file Claude Code wrote (`npm run figma-save -- get_variable_defs
   <node> <source> --force` when an older entry is there). Never retype a value.
3. **Compare:** `npm run tokens-check`. It prints one line and stops when the
   guide has no variables; otherwise it writes
   `docs/reviews/<date>-tokens-drift.json` (shape:
   `docs/schemas/tokens-drift.schema.json`) and lists each drift by id.
4. **Show Jordan the list** (id, what differs, the suggested value) and say
   `new` and `missing` items need his call (which slot or style). **Nothing
   changes until he approves items by id.**
5. **Apply only the approved items:** write each one's `suggested` value at its
   `tokensPath` in `docs/style-guide/tokens.json` (for `new` / `missing`, what
   Jordan decided), then Step 3 below (`npm run theme`, build, lint). Rejected
   items stay as they are; the report is never edited by hand.

## Step 1: Read the style guide

**Figma first (`styleGuide` in `docs/figma.json`).** Store first
(`docs/conventions/figma-store.md`): look for the entry before calling Figma.

1. **Structure:** `docs/figma-cache/raw/<node>.xml`. Missing: `get_metadata` on
   the style guide node, save it (`npm run figma-save -- get_metadata <node>
   <source>`), then `npm run figma-frames -- <node>` and read the reading view
   by targeted reads (Grep for `Colo`, `Type`, `Text`, `Button`, `Spacing`; never
   Read the whole view or the raw XML). It shows the guide's parts and their
   node ids.
2. **Values:** `docs/figma-cache/<node>/` (design context). Missing:
   `get_design_context` with `excludeScreenshot: true` on the style guide node,
   or per part (colours, type, buttons) when the whole guide is sparse or too
   large; save each from the file Claude Code wrote with
   `npm run figma-save -- get_design_context <node> <source>` (an inline result
   is never saved: read a smaller part). Read the saved
   blocks by Grep (`#[0-9A-Fa-f]{6}`, `font-family`, `font-size`, `font-weight`,
   `line-height`, `letter-spacing`, `uppercase`, `italic`, `rounded`), never whole.
3. **Full tier only:** `get_variable_defs` on the style guide node. When it
   returns variables, save them as received (`npm run figma-save --
   get_variable_defs <node> <source>`, into `docs/figma-cache/vars/`) and prefer
   them: colour, text and spacing variables name the tokens. When it returns
   nothing, carry on from the design context (Essentials).
4. **Repeating sizes:** gaps, paddings and image shapes that repeat in what the
   store already holds (the style guide, plus any page or section design context
   saved before this run). A size seen in three or more places that isn't a
   quarter-rem step gets a spacing key; a repeating image shape gets a named
   aspect ratio. A one-off snaps to the nearest quarter-rem step and is listed in
   the summary. Don't fetch page frames just for this: `/section` can add a key
   later (edit `tokens.json`, rerun `npm run theme`).

Count your Figma calls (Jordan's Dev seat has about 200 a day) and put the number
in the summary.

**No Figma link:** the screenshots in `docs/style-guide/`. View every image. If
there is neither a link nor screenshots, stop and ask Jordan for the style guide.
Also read the current `docs/style-guide/tokens.json` if it already exists (a re-theme).

## Step 2: Write tokens.json. Then STOP.

Write `docs/style-guide/tokens.json` to `docs/schemas/tokens.schema.json` (the
schema has every field; `npm run validate -- docs/style-guide/tokens.json` checks
it). **Write values exactly as the source gives them** (px, %, hex); never convert
by hand: the script converts (px / 16 = rem; line height to a ratio;
letter-spacing to `em`).

- `schemaVersion: 1`, `readFrom`: `figma`, `screenshots` or `hand`.
- `colors`: the six slots `primary, secondary, accent, tertiary, dark, light`,
  each `{ "name": "<guide color name>", "hex": "#RRGGBB" }`. Mapping:
  `primary` = main brand / CTA color; `dark` = darkest neutral (may equal
  primary); `light` = lightest background; the rest fill `secondary, accent,
  tertiary` by prominence. Hexes exactly as the guide gives them. A slot the
  guide has no colour for may take one from the design itself (a hover fill);
  say where in its `name` ("from the buttons' hover fill, not a guide colour"),
  which `/design` shows.
- `headingColor`, `accentColor`: which slot drives `--heading-color` (normally
  `dark`) and `--accent-color` (default `secondary`).
- `bodyColor` (optional): the slot for body text (`--body-color`: unclassed
  text and the `.text-paragraph*` / `.text-caption*` classes; headings and the
  other `.text-*` classes take `--heading-color`). So name the guide's body
  styles `text-paragraph-*` and its captions `text-caption`. Leave it out when
  body text is the usual dark (light on a dark site); set it when the guide's
  body text has its own colour. The script flags it under 4.5:1 on the page
  background.
- `siteTheme`: `"light"` (default) or `"dark"`: **dark when the guide's pages
  sit on its dark colour** (the page frames' background is the `dark` slot, or
  the guide says so). A dark site normally has `headingColor: "light"`; the
  script flags a heading colour under 4.5:1 on the page background. It gives the
  site the dark nav on every page, the dark mobile panel and dark form, modal
  and `/design` surfaces. Not sure? Ask Jordan; don't guess.
- `fonts.heading` / `fonts.body` (`null` for a single typeface): `{ "family",
  "source", "fallback": "sans"|"serif"|"mono" }`. **Source:**
  - `google`: on Google Fonts (next/font/google).
  - `fontshare`: on fontshare.com; add `"slug"` (the last part of
    `fontshare.com/fonts/<slug>`). The script downloads only the WOFF2 weights and
    styles the styles use, plus the licence (`FFL.txt`), into `app/fonts/`.
  - `local`: the client supplied the files; list them in `"files"`.
  - `other`: anywhere else (Adobe Fonts, a foundry): the script stops and lists
    the files it needs. Say so in the summary.
  Not sure which? Ask Jordan; don't guess. A face used only outside the type
  styles (a button hover in 600 italic) goes in `"extraFaces": ["600 italic"]`
  so it loads too; check the buttons for this before running the script.
- `radius`: the standard roundness (usually the buttons'). One value; the script
  keeps only `none`/`DEFAULT`/`full`.
- `spacing` (optional): added keys for repeating sizes (Step 1.4). A numeric key
  means exactly that many rem (`"14": "224px"`); anything else gets a name
  (`"section": "120px"`). **Never a numeric key with another value** (here `w-10`
  is 160px, not Tailwind's 40px) and never a key already in the starter's scale.
- `aspectRatios` (optional): `{ "card": "4 / 3" }` → `aspect-card`.
- `styles`: **one key per guide type style.** Keys are `h1`-`h6`, `hero-title`,
  and `.text-*` class names without the dot (`text-paragraph-lg`). Each: `size`
  (desktop size: the clamp max), `weight`, `lineHeight`, and as the guide has
  them: `letterSpacing` (`-2%` as Figma shows it), `fontStyle` (`italic`),
  `textTransform` (`uppercase` for Figma's upper case), `min` (to override the
  fluid floor), `font` (split mode only), `guideName`. These apply to h1-h6 too.
  Reproduce the guide faithfully: Paragraph Large and Small become
  `text-paragraph-lg` and `text-paragraph-sm`, not one class. **A Figma text
  style and the guide's written spec disagree:** use the written spec and list
  the conflict as an item for Alyssa in `docs/build-notes.md`. No distinct hero
  size: mirror H1 into `hero-title` and note it. **Don't add `text-h1`…`text-h6`:**
  the script makes those size-only classes from `h1`-`h6` (an element's outline
  level and its look can differ: `<h2 className="text-h3">`).
- `aliases`: **keep every starter class the guide doesn't define**, pointing it
  at the nearest style: `{ "text-overline": "text-caption" }`. The starter ships
  `hero-title, text-overline, text-subheading, text-paragraph, text-caption,
  text-button`; any of these not in `styles` must be in `aliases`.

Then present a short summary: where the values came from (Figma node, or the
screenshots), the slot mapping, single vs split font and each font's source,
which styles map to which classes, added spacing keys and aspect ratios, the
one-off sizes that snap, aliases, and Figma calls used. Colour wording: from
Figma, say the hexes are exact and only the mapping needs checking; from
screenshots, ask Jordan to check the hexes. Say whether the site is light or
dark and why. **Stop and wait** for Jordan.

## Step 3: Run the script

After approval:

1. `npm run theme -- --dry-run`. For a Fontshare font it prints the download URL
   and the files it would write: show Jordan that line before the first real
   run (it is the first network download of the project).
2. `npm run theme`. It validates `tokens.json` against the schema, downloads what
   is missing (a rerun with the files present downloads nothing), regenerates
   the `/* @gen:* */` regions of `tailwind.config.js` (colours, fonts, radius,
   added spacing, aspect ratios), `app/globals.css` (headings with their own
   style and case, the `.text-*` classes, `.text-h1`…`.text-h6`, the
   `--site-bg` page background and `--body-color` body text), `app/layout.js` (`next/font/google` or
   `next/font/local`) and `data/config/theme.js` (the `/design` preview,
   `siteTheme.mode` and the contact emails' `emailColors`), and prints flags.
   Read the flags back to Jordan. If it fails, fix `tokens.json` and re-run; it
   is deterministic and safe to re-run.

Then run `npm run build` and `npm run lint`. Fix what breaks. For a `local` font,
remind Jordan to drop the `.woff2` files in `app/fonts/` (the build fails until
they exist). For any self-hosted font, the licence goes in the hand-off (runbook
B6): Fontshare fonts ship `app/fonts/FFL.txt`.

## Step 4: Style the buttons. Then STOP.

Read the guide's buttons from the store (their design context; Step 1.2) or the
screenshots: shape, fill or outline, border, padding, type style, icon or arrow,
hover state if shown, and which background each sits on. Then edit
`components/ui/buttonStyles.js` to match. Never edit `ButtonLink.js`: it is
starter code and imports the look from `buttonStyles.js` (so does `PhoneButton`,
a server component).

- **"On light" and "on dark" come from the guide.** Name the backgrounds the
  guide shows its buttons on, and write the mapping in the summary: "on light =
  on White (#FFFFFF), on dark = on Navy (#0B2545)". A button shown only on one
  background: build the other from the theme with enough contrast and say so.
- **Keep the six variant keys exactly** (`primary-on-light`, `primary-on-dark`,
  `secondary-on-light`, `secondary-on-dark`, `tertiary-on-light`,
  `tertiary-on-dark`): `/section` and the reviewer pick variants by these names.
  Keep the exports (`VARIANTS`, `BUTTON_BASE`, `hasArrow`, `Arrow`).
- Restyle `VARIANTS`, `BOX` and `BUTTON_BASE`. Only the six color slots, the
  radius keys left after Step 3, the spacing scale (with its added keys) and
  `.text-*` classes that exist in `app/globals.css` (grep first; `text-button` is
  the usual one). Paddings that aren't a step: snap and list them. Class names
  written out literally. Hover and focus states included.
- **Tertiary** starts as a text link + arrow (no box). If the guide has a text
  link button, restyle it; if not, give `tertiary-*` the nearest boxed style and
  make `hasArrow` return `false` (or drop the arrow for that look), and say so.
- **The arrow:** if the guide shows one, download it with
  `npm run figma-asset -- <asset url from the design context> public/images/icons/arrow-right.svg`
  (single colour, unchanged): `Arrow` draws it as a CSS mask in the text colour.
  Change `hasArrow` if the guide puts it on other variants. No arrow in the guide
  and no text-link style: `hasArrow` returns `false`.
- If the guide shows fewer than three button styles, map the missing variants to
  the nearest style that still contrasts on its background, and say which. If it
  shows no buttons at all, leave the file and the marker alone and ask Jordan.
- **Delete the `// STARTER TEMPLATE BUTTON` first line of `buttonStyles.js`.**
  `npm run check`, `/section` and the reviewer read it to tell whether the
  buttons are styled.

Run `npm run build` and `npm run lint`. Fix what breaks. Then summarize how each
variant maps to the guide (with the on light / on dark backgrounds), and anything
you inferred. **Stop and wait** for Jordan to check the Buttons tab at
`localhost:3000/design`. Apply any corrections before moving on.

## Step 5: Hand off

Finish with: the slot mapping and font decision (with its source) in one or two
lines, anything flagged (inferred radius, mirrored hero, a starter class aliased,
an inferred button variant, snapped one-off sizes, a font licence to note), and:
**"Check localhost:3000/design"**: the Buttons, Colors and Typography tabs now
show this client's real system. Suggest `/schema` as the next step.

## Session end

When the run ends (or Jordan stops at a pause), per `docs/conventions/session-handoff.md`:

1. Update `docs/build-notes.md`: Pick up here (≤15 lines), Current step, Built,
   Decisions (slot mapping, font and source, added spacing keys, button calls
   Jordan made), Open items by owner, Figma calls used, Next session kickoff
   (usually `/schema`).
2. Say: "Check your context indicator: under 150k continue, over 150k start a new
   session." Never estimate your own context usage; ask Jordan to check the indicator.
3. Print the next-session kickoff line.
