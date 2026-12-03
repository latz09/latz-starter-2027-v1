# 0016. Button styling comes from the client's design

**Status:** Accepted (starter 1.4.1)

**Decision:** Each client's buttons are styled from its own style guide. `/theme`
has a second step that reads the guide's buttons and restyles the `VARIANTS` and
base classes in `components/ui/ButtonLink.js`, then removes the
`STARTER TEMPLATE BUTTON` marker. The four starter button kits and the
`/design/buttons` page are removed. `/design` still previews ButtonLink's variants.

**Why:** The kits were a menu of looks unrelated to the client's design, and no
step in the flow said when to pick one, so sections were built on placeholder
buttons and launch was blocked on a choice nobody had scheduled. The style guide
already shows the buttons, so the theme step can read them like colors and type.

**Consequences:** Keep the six variant names (`primary|secondary|tertiary` ×
`on-light|on-dark`): `/section` and the reviewer pick by them. Restyling
ButtonLink is the one client edit to that file that 0011 allows. `npm run check`
blocks while the marker is still there. Don't reintroduce a kit menu.
