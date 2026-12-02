# 0012. The Figma design is the source of truth

**Status:** Accepted (starter 1.3.0)

**Decision:** The Figma design (screenshots in `docs/` today, the Figma MCP later)
is the only required input. The overview, wireframe, content draft and design
brief are optional background. Where one disagrees with Figma, Figma wins and
`/schema` lists the difference. Copy priority: final copy in Figma, then the
content draft where Figma shows placeholder text, otherwise empty and flagged.

**Why:** The designer reworks sections and copy in Figma after the wireframe, so
the earlier docs are often out of date by build time.

**Consequences:** Never follow an optional doc silently. Behavior Figma can't show
(CMS vs hardcoded, collections, who edits what) is asked; Jordan decides. Figma
comment pins are annotations, not copy.
