# 0001. One repo per client, Studio embedded at `/latz-studio`

**Status:** Accepted (starter 1.0.0)

**Decision:** Each client is one Next.js repo with the Sanity Studio embedded at
`/latz-studio` (`basePath` in `sanity.config.js`, `studioPath` in `sanity/env.js`,
the `app/latz-studio/` folder). The Studio ships with the site; there is no
separate Studio repo and no `sanity deploy`. The Studio route is noindexed three
ways: next-sanity's own `robots: noindex` metadata, an `X-Robots-Tag` header from
`proxy.js`, and the sitemap exclude + `robots.txt` disallow in `next-sitemap.config.js`.

**Why:** One repo, one deploy, one place to look. The client owns all of it.

**Consequences:** Don't run `sanity deploy` or add a second Studio. Never wrap the
Studio in site chrome (it lives outside `app/(site)/`). Changing the Studio path
means changing all three places at once. Keep `NOINDEX_PREFIXES` (proxy) and
`NOINDEX_PATHS` (sitemap) in sync.
