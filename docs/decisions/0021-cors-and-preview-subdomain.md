# 0021. CORS and the dev preview subdomain; www is canonical

**Status:** Accepted (starter 1.7.0). Supersedes 0006.

**Decision:** Clients never use a vercel.app URL. The dev preview is
`<slug>.latzwebdesign.com` on Jordan's domain. A wildcard DNS record covers it,
so only the Vercel domain is added (runbook A4). The canonical URL is
`https://www.<domain>`: Vercel's primary domain is www, and the apex redirects
to it.

`new-client` sets the Sanity CORS origins, each with credentials:
`http://localhost:3000`, `https://<domain>`, `https://www.<domain>` and
`https://<slug>.latzwebdesign.com`. Apex and www do no harm before launch and save
a launch step.

During dev, Vercel's `NEXT_PUBLIC_SITE_URL` is the preview URL (`.env.local`
keeps www). At launch:
- B1: the preview domain comes off the Vercel project before the transfer.
- B3: the preview origin comes off Sanity CORS, and `NEXT_PUBLIC_SITE_URL`
  becomes `https://www.<domain>`.

**Why:** A wildcard origin (`https://*.vercel.app`) with credentials lets any
matching site make credentialed requests to the project (0006's reason, kept).
A vercel.app URL in front of a client looks unfinished and changes with the
project. Jordan's subdomain is stable and stays out of the client's Vercel team.
`proxy.js` noindexes every `*.latzwebdesign.com` and `*.vercel.app` host.

**Consequences:** No wildcard origins, no vercel.app origins. After launch the
list is exactly localhost, apex and www. `check -- --launch` blocks a site URL
that isn't `https://www.` or is the preview subdomain or vercel.app.

Pass 1b of 1.7.0 makes `new-client` add the preview origin, and add the preview
host to `data/config/insights.js` `ignoredReferrers`. Until then, add both by
hand.
