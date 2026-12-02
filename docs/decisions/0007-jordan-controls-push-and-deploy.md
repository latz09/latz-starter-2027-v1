# 0007. Jordan controls git push and deploys

**Status:** Accepted (starter 1.1.0)

**Decision:** Vercel deploys on push, and only Jordan pushes. `.claude/settings.json`
denies `git push`, `vercel` and `npx vercel` (both Bash and PowerShell) and reading
real `.env` files (`.env`, `.env.local`, `.env.*.local`, `.env.production`,
`.env.development`). Commits are asked for, never automatic.

**Why:** A push is a deploy. It should always be a human decision.

**Consequences:** Claude never pushes, deploys or runs `vercel`, and commits only
when asked. These rules are guardrails against mistakes, not a vault: they don't
make the machine secure, so secrets still stay out of the repo and out of code.
