---
name: theme
description: Client projects only. Read the style guide screenshots in docs/style-guide/ into tokens.json, pause for review, run the theme script, then style the button variants in buttonStyles.js from the guide's buttons and pause again.
disable-model-invocation: true
argument-hint: "(no arguments)"
---

# /theme

Turns the client's brand style guide into the project's themed foundation: the
colors, type scale and radius in `tailwind.config.js`, `app/globals.css` and
`app/layout.js`, the `/design` preview, and the button styles in
`components/ui/buttonStyles.js` (decision 0026). This is **step one** for every client, before
`/schema` and `/section`. Follow `CLAUDE.md` for conventions; button and component rules are in
`.claude/skills/section/components.md`.

The split: **you** (judgment) read the screenshots and decide the slot mapping,
the class-to-style mapping, aliases and single-vs-split font, writing them into
`docs/style-guide/tokens.json`. The **script** (`npm run theme`) does the
mechanical regeneration of the four files from that JSON. Without Claude, Jordan
runs `npm run theme -- --init`, fills the JSON by hand, and runs `npm run theme`.
The buttons are judgment only (no script): you restyle the variants in
`components/ui/buttonStyles.js` to match the guide (decision 0026).

## Guard

Read `package.json`. If `name` is `latz-starter`, stop and say: "/theme is for
client projects. This is the starter, and only /promote edits it." Do nothing else.

## Session start

Targeted reads only (`docs/conventions/session-handoff.md`): the **Pick up here**
block of `docs/build-notes.md` (Read with `limit: 25`), the `Design tier` line of
`docs/build-plan.md`, and `styleGuide` in `docs/figma.json`. Missing or still a
template: say so in one line and carry on.

## Step 1: Read

- The style guide screenshots in `docs/style-guide/`. View every image. If the
  folder is empty or missing, stop and ask Jordan to add the style guide there.
- The current `docs/style-guide/tokens.json` if it already exists (a re-theme).

## Step 2: Write tokens.json. Then STOP.

Write `docs/style-guide/tokens.json` (create `docs/style-guide/` if needed).
Shape, every field required unless noted:

- `colors`: the six slots `primary, secondary, accent, tertiary, dark, light`,
  each `{ "name": "<guide color name>", "hex": "#RRGGBB" }`. Mapping:
  `primary` = main brand / CTA color; `dark` = darkest neutral (may equal
  primary); `light` = lightest background; the rest fill `secondary, accent,
  tertiary` by prominence. Use the guide's hex values exactly.
- `headingColor`, `accentColor`: which slot drives `--heading-color` (normally
  `dark`) and `--accent-color` (default `secondary`).
- `fonts.heading`: `{ "family", "source": "google"|"local", "fallback":
  "sans"|"serif"|"mono", "italic": false }`. `fonts.body`: `null` for a single
  typeface, or the same shape when the guide uses a distinct body face (split
  mode). For `source: "local"`, add `"files": [{ "file": "Name.woff2", "weight":
  "400", "style": "normal" }, ...]` (placed in `app/fonts/`). Optional
  `"weights": ["400","600"]` to pin the loaded weights; otherwise the script
  collects them from the styles.
- `radius`: the standard roundness, e.g. `"0.5rem"` (usually the buttons'). One
  value; the script keeps only `none`/`DEFAULT`/`full`.
- `styles`: **one key per guide type style.** Keys are `h1`-`h6`, `hero-title`,
  and `.text-*` class names (write them without the dot: `text-paragraph-lg`).
  Each: `{ "guideName": "<label in the guide>", "size": "<rem>" (the clamp max),
  "weight": <number>, "lineHeight": "110%"|1.35|"normal", "letterSpacing":
  "<rem>" (optional, verbatim from the guide), "min": "<rem>" (optional, to
  override the derived fluid floor), "uppercase": true (optional), "font":
  "heading"|"body" (optional, only in split mode to override the default) }`.
  Reproduce the guide faithfully: if it has Paragraph Large and Paragraph Small,
  make `text-paragraph-lg` and `text-paragraph-sm`, don't collapse them. If the
  guide has no distinct hero size, mirror H1 into `hero-title` and note it.
- `aliases`: **keep every starter class the guide doesn't define**, pointing it
  at the nearest style so components don't break:
  `{ "text-overline": "text-caption", "text-paragraph": "text-paragraph-sm" }`.
  The starter ships `hero-title, text-overline, text-subheading, text-paragraph,
  text-caption, text-button`; any of these not in `styles` must be in `aliases`.

Then present a short summary: the slot mapping, single vs split font, which
styles map to which classes, and any aliases. **Stop and wait** for Jordan to
check the hexes and values.

## Step 3: Run the script

After approval, run `npm run theme`. It validates `tokens.json`, regenerates the
`/* @gen:* */` regions of `tailwind.config.js`, `app/globals.css`,
`app/layout.js` and `data/config/theme.js` (the `/design` preview and the
contact emails' `emailColors`), and prints flags (slot mapping, single/split,
derived fluid mins, aliases, which slot the email accent took, self-hosted font
reminders). Read the
flags back to Jordan. If it fails validation, fix `tokens.json` and re-run; it is
deterministic and safe to re-run.

Then run `npm run build` and `npm run lint`. Fix what breaks. For a self-hosted
(`local`) font, remind Jordan to drop the `.woff2` files in `app/fonts/` (the
build fails until they exist) and to check the license for client use.

## Step 4: Style the buttons. Then STOP.

Look at the buttons in the style guide screenshots (shape, fill or outline,
border, padding, type style, icon or arrow, hover state if shown, on light and on
dark). Then edit `components/ui/buttonStyles.js` to match. Never edit
`ButtonLink.js`: it is starter code and imports the look from `buttonStyles.js`
(so does `PhoneButton`, a server component).

- **Keep the six variant keys exactly** (`primary-on-light`, `primary-on-dark`,
  `secondary-on-light`, `secondary-on-dark`, `tertiary-on-light`,
  `tertiary-on-dark`): `/section` and the reviewer pick variants by these names.
  Keep the exports (`VARIANTS`, `BUTTON_BASE`, `hasArrow`, `Arrow`).
- Restyle `VARIANTS`, `BOX` and `BUTTON_BASE`. Only the six color slots, the
  radius keys left after Step 3, literal-rem spacing and `.text-*` classes that
  exist in `app/globals.css` (grep first; `text-button` is the usual one). Class
  names written out literally. Hover and focus states included.
- **Tertiary** starts as a text link + arrow (no box). If the guide has a text
  link button, restyle it; if not, give `tertiary-*` the nearest boxed style and
  make `hasArrow` return `false` (or drop the arrow for that look), and say so.
- **The arrow:** if the guide shows one, save it (single colour, unchanged from
  the guide) over `public/images/icons/arrow-right.svg`: `Arrow` draws it as a
  CSS mask in the text colour. Change `hasArrow` if the guide puts it on other
  variants. No arrow in the guide and no text-link style: `hasArrow` returns
  `false`.
- If the guide shows fewer than three button styles, map the missing variants to
  the nearest style that still contrasts on its background, and say which. If it
  shows no buttons at all, leave the file and the marker alone and ask Jordan.
- **Delete the `// STARTER TEMPLATE BUTTON` first line of `buttonStyles.js`.**
  `npm run check`, `/section` and the reviewer read it to tell whether the
  buttons are styled.

Run `npm run build` and `npm run lint`. Fix what breaks. Then summarize how each
variant maps to the guide, and anything you inferred. **Stop and wait** for
Jordan to check the Buttons tab at `localhost:3000/design`. Apply any
corrections before moving on.

## Step 5: Hand off

Finish with: the slot mapping and font decision in one or two lines, anything
flagged (inferred radius, mirrored hero, a starter class aliased, an inferred
button variant), and: **"Check localhost:3000/design"**: the Buttons, Colors
and Typography tabs now show this client's real system. Suggest `/schema` as the
next step.

## Session end

When the run ends (or Jordan stops at a pause), per `docs/conventions/session-handoff.md`:

1. Update `docs/build-notes.md`: Pick up here (≤15 lines), Current step, Built,
   Decisions (slot mapping, font, button calls Jordan made), Open items by owner,
   Figma calls used, Next session kickoff (usually `/schema`).
2. Say: "Check your context indicator: under 150k continue, over 150k start a new
   session." Never estimate your own context usage; ask Jordan to check the indicator.
3. Print the next-session kickoff line.
