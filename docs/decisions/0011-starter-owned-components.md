# 0011. Starter-owned components

**Status:** Accepted (starter 1.1.0). Its ButtonLink part is superseded by 0026.

**Decision:** `components/layout/Section.js`, `components/ui/ButtonLink.js` (apart
from styling its variants in `/theme`, see 0016), `components/ui/SanityImage.js`, the CMS utilities in
`utils/`, and the regions `npm run theme` generates are starter code. Client builds
use them; they don't edit them.

**Why:** Every client shares the same building blocks, so a fix in one place helps
all of them, and Claude can rely on their props.

**Consequences:** Need a change? Make it in the client, then `/promote` it so the
starter gets the generic version. Don't fork `Section` per client; use its props
(`as`, `id`, `bg`, `py`, `className`).
