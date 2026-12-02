# 0013. Screenshot naming

**Status:** Accepted (starter 1.2.0)

**Decision:** One screenshot per section, named `NN-<page-slug>-page-<section-name>.ext`
(`01-home-page-landing-hero.png`), NN restarting per page. The slug picks the page
and schema type, the section name becomes the schema group (`landingHero`) and the
component (`<LandingHero/>`), NN sets the order. `title` and `seo` are reserved.

**Why:** The scripts (`docs`, `new-section`, `seed --init`, `report`) and the skills
derive everything from the file name, so the name is the contract.

**Consequences:** Rename mis-named screenshots instead of working around them
(`npm run docs` flags them). Section names are unique per page.
