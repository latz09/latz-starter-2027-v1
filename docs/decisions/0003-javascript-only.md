# 0003. JavaScript only

**Status:** Accepted (starter 1.0.0)

**Decision:** Every file is `.js` (or `.mjs`/`.jsx` where a tool needs it). Never
`.ts` or `.tsx`, no `tsconfig.json`. Path aliases live in `jsconfig.json`.

**Why:** One language across every client repo keeps the build, the scripts and
the handbook simple, and nothing in the stack requires TypeScript.

**Consequences:** Don't add TypeScript files, types packages or a `tsconfig`.
Tools that scaffold TypeScript by default (`npm create sanity@latest`, some
generators) are not used (see 0004).
