<!-- build-plan: template. Delete this line once the plan is filled in. -->
# Build plan: <Client Name>

Runbook step A0 (`docs/specs/09-client-setup-runbook.md`). Written before A1, saved
here once the client folder exists. `/schema` reads this file and the "Build plan"
summary in `CLAUDE.md`. Client-specific: never copy it into the starter.

**Written:** <date> · **Proposal sent:** <date or "not yet">

**Design tier:** <Essentials / Full>
(spec 16 S17. Essentials, every client: final designs on one page, frames
`<Page>-Desktop` / `<Page>-Mobile`, sections named, Ready for dev, buttons from
the style guide. Full, larger sites or when the client pays for it: also
variables, auto layout, components with variants, named layers. Same value goes
in `docs/figma.json` `tier`.)

## Standard

What the starter already covers. Tick what this site uses, add the pages.

- [ ] Pages and Sanity content: <list the pages, comma-separated, keyed as in docs/figma.json: home, about, blog/[slug]>
- [ ] Contact form and leads (private `leads.*` IDs, attribution, `lead_submitted`)
- [ ] Client Insights (first-party tracking, journeys in Neon at launch)
- [ ] SEO (SEO Settings, per-page SEO, sitemap)
- [ ] Legal pages (privacy policy, ...)
- [ ] Blog (opt-in, still Standard: `npm run add-blog` adds posts, categories, /blog and /blog/[slug]; list blog and blog/[slug] under pages above)

## Custom items

Anything the starter doesn't cover: extra forms, payments (Square), e-commerce
(Shopify), booking, third-party embeds or APIs, member areas. One block per item.
None? Write "None." and delete the block.

### <Custom item name>

- **What it does:** <one or two lines>
- **Who owns the data:** <Sanity / the third party / both: which fields live where>
- **Client accounts and fees:** <accounts in the client's name; the third party's monthly or per-transaction fees, for the proposal>
- **Keys and env vars:** <names only, never values; dev/sandbox vs live>
- **Leads and tracking:**
  - Creates a lead through the contact API path? <yes / no / how>
  - Conversion other than a lead (purchase, booking)? <what, and how it's tracked>
  - Sends the visitor off the site? <domain to add to `ignoredReferrers` at A5.6>
- **Runbook steps it changes:** <A4 env vars, B3, B5 tests, ...>
- **Verify by hand before launch** (`check -- --launch` doesn't know about it): <list>

## Open questions

- <question, and who answers it>
