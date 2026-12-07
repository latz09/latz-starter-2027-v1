# 0026. Button styles live in buttonStyles.js, styled from the client's design

**Status:** Accepted (starter 1.7.2). Supersedes 0016, and the ButtonLink part of 0011.

**Decision:** Each client's buttons are styled from its own style guide, in
`components/ui/buttonStyles.js`: `VARIANTS`, `BUTTON_BASE`, `hasArrow` and
`Arrow`, a plain module (no `'use client'`). `ButtonLink.js` (a client
component) and server components such as `PhoneButton` import the look from
it. `/theme` Step 4 reads the guide's buttons, restyles `buttonStyles.js` and
removes its `STARTER TEMPLATE BUTTON` marker. `ButtonLink.js` itself is starter
code like `Section`: client builds don't edit it. The starter's `tertiary-*`
variants are a text link with an arrow (no box), the arrow a CSS mask of
`public/images/icons/arrow-right.svg` so it takes the text color; `/theme`
restyles them or maps them to the nearest boxed style. No button kits;
`/design` previews the variants.

**Why:** A server component can't import values from a `'use client'` file, so
a server-rendered button (the phone button reads SEO Settings on the server)
couldn't share ButtonLink's look; the rehearsal split it out. The style guide
already shows the buttons, so the theme step reads them like colors and type
(the reason for 0016: the old kits were unrelated to the client's design).

**Consequences:** Keep the six variant names (`primary|secondary|tertiary` ×
`on-light|on-dark`): `/section` and the reviewer pick by them. Restyling
`buttonStyles.js` (and replacing the arrow file) is the client's one button
edit; never style in `ButtonLink.js` or copy the classes into a component.
`npm run check` blocks while the marker is in `buttonStyles.js` (or, in a
project from before 1.7.2, in `ButtonLink.js`). Don't reintroduce a kit menu.
