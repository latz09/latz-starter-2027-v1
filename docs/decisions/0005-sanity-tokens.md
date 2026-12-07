# 0005. Which code uses which Sanity token

**Status:** Superseded by 0022 (starter 1.7.0). Was: Accepted (starter 1.0.0, seed added in 1.3.0)

**Decision:**
- Published reads (every normal page): no token, public dataset (`sanityClient`).
- Draft mode / Presentation tool: `SANITY_VIEWER_TOKEN` (viewer), added in `fetchContent.js` and used by
  `app/api/draft-mode/enable/route.js` to validate the preview request.
- Writes: `SANITY_API_TOKEN` (editor), used only by `pages/api/submitContactForm.js`
  and `scripts/seed.mjs`.

**Why:** Least privilege. The token that can write is in two places only.

**Consequences:** Tokens are never `NEXT_PUBLIC_` and never in code. Claude never
reads `.env*` files; the seed script reads `.env.local` itself. Don't add a token
to a read path that works without one.
