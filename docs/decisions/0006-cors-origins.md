# 0006. CORS: localhost, live domain and www only

**Status:** Superseded by 0021 (starter 1.7.0). Was: Accepted (starter 1.0.0)

**Decision:** A client's Sanity project allows exactly `http://localhost:3000`,
`https://<domain>` and `https://www.<domain>`, each with credentials allowed (the
embedded Studio needs them). `new-client --domain` adds all three.

**Why:** A wildcard origin for Vercel previews (`https://*.vercel.app`) with
credentials lets any site on a matching host make credentialed requests to the
project.

**Consequences:** No wildcard CORS origins. The Studio is used on localhost or the
live domain, not on Vercel preview URLs.
