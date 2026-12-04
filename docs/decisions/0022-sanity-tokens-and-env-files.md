# 0022. Which code uses which Sanity token, and who reads `.env.local`

**Status:** Accepted (starter 1.7.0). Supersedes 0005.

**Decision:**
- **Published reads** (every normal page) use no token: the dataset is public
  (`sanityClient`). Leads stay private through their path IDs (0019), not a token.
- **Draft mode and the Presentation tool** use `SANITY_VIEWER_TOKEN` (viewer). It
  is added in `fetchContent.js`, and `app/api/draft-mode/enable/route.js` uses it
  to validate the preview request.
- **Writes** use `SANITY_API_TOKEN` (editor), in two places only:
  `pages/api/submitContactForm.js` and `scripts/seed.mjs`.
- **One read-only use of the editor token:** `npm run check -- --launch` uses it
  to look for leads with a root ID. `check` requires the token.
- **Scripts that read `.env.local` themselves:** `seed`, `check`,
  `email-domain` and `insights-db`. `new-client` writes it.
- **Claude never reads `.env.local`,** nor `.env`, `.env.*.local`,
  `.env.production`, `.env.development` or `.env.neon` (all are denied in
  `.claude/settings.json`). `DATABASE_URL`, `CRON_SECRET` and `RESEND_API_KEY`
  are never printed by any script.

**Why:** Least privilege. The token that can write lives in two places. The
scripts read secrets themselves so they never pass through the conversation.

**Consequences:** Tokens are never `NEXT_PUBLIC_` and never in code. Don't add a
token to a read path that works without one. A new script that needs a secret
reads `.env.local` itself and never prints the value.
