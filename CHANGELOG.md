# Changelog

Starter versions. Client projects record the version they began from in `package.json` → `latzStarter`.

Format: one section per version, newest first. Patch = fix, minor = new feature, major = breaks existing client code.

---

## 1.7.2 (unreleased)

### Added
- PhoneButton (P4), a starter shared component (components/ui/PhoneButton.js): async server component for every call button. The number comes only from SEO Settings (tel: digits only), the caller passes prefix, variant, location (written as data-track-location) and unstyled. A plain <a>, so one phone_click and no cta_click; renders nothing without a phone. Docs: CLAUDE.md (component rule, tree, Insights events and location), spec 07, HANDBOOK glossary, /section SKILL, reviewer.
- Opening hours (P5, spec 16 S11): seoSettings.openingHours[{ days[], closed, opens, closes }] (days multi-select, 24h HH:MM validation, opens/closes hidden when closed, row preview), projected by FETCH_SEO_SETTINGS_QUERY, output by buildOrganizationSchema as openingHoursSpecification (closed and incomplete rows dropped, key omitted when none). /schema still never edits seoSettings.js: sections that show hours read them from the SEO Settings query. Docs: /schema SKILL, patterns.md (siteSettings, Contact), CLAUDE.md, HANDBOOK. Existing clients: copy the field, the query line and buildOpeningHours.
- altField partial (P6, sanity/schemaTypes/partials/altField.js): alt text inside a single image (fields: [altField]), a warning (not an error) while the image is set and the alt is empty. The testimonial photo uses it. Image projections become image{ alt, asset->{url}, hotspot }; image arrays keep { image, alt } objects (images[]{ _key, alt, image{ asset->{url}, hotspot } }). Docs: CLAUDE.md (image query and schema rules, the two forms side by side in a table), /schema SKILL, patterns.md (testimonial photo), seed.md (single image alt seeds next to $image).
- seoSettings seed file (P8): every /schema Phase 1 writes docs/seed/seoSettings.json with the business facts the design shows (siteName, phone, public email, address, openingHours, serviceAreas), never the SEO copy (A5.6) or OG image (B3). No public email in the design: email left out with a _todo, never a @latzwebdesign.com stand-in; runbook A5.6 asks the client for every open business fact. Shape in seed.md; /schema SKILL, CLAUDE.md, HANDBOOK, runbook 09.
- npm run icons (F28, scripts/icons.mjs): the favicon set from the square brand mark (public/images/logos/brand-mark.png or .svg, on its contrasting background: the Studio logo rule; --src overrides) → app/favicon.ico (16/32/48, PNG-in-ICO), app/icon.png (512), app/apple-icon.png (180, flattened onto the mark's dominant colour). Must be square; idempotent (unchanged files are not rewritten); refuses in the starter. Uses sharp, which Next already installs: no new package. Docs: runbook A5.6, HANDBOOK (scripts table, A5.6, quick list), CLAUDE.md.
- Default accessibility statement (F6): app/(site)/legal/accessibility/page.js was the word "accessibility". It now says the site aims to conform to WCAG 2.2 AA (nothing stronger), lists what the build does (headings and landmarks, alt text, keyboard use with a visible focus outline, labelled fields, readable contrast), names limitations, and gives the SEO Settings email and phone (PhoneButton, unstyled) for problems and other formats. check blocks while the stub is there (a page without "WCAG"). /legal (C2) tailors it per client. Docs: runbook B4, HANDBOOK check row, CLAUDE.md. Existing clients: copy the page.
- check -- --launch: SEO Settings email (F7). Blocks while SEO Settings has no email or a @latzwebdesign.com one (an unauthenticated Sanity query; the value is never printed): it is the public address in the footer, both legal pages and the JSON-LD. Docs: runbook B3 item 8 and B4, HANDBOOK B3/B4/check rows, CLAUDE.md, README.
- Logo footer slot and alt (P7): components/lib/Logo.js gets a footer variant (pointing at the default file until a business-name-footer.png is added) and builds its alt from a siteName prop ("<siteName> home", "Home" with none; an explicit alt still wins; SVG components get role=img + aria-label). Footer passes variant='footer' and siteName; SiteShell passes seo.siteName through NavigationContainer and StickyNav to both navbars, so the navbar logos no longer say "logo". Docs: CLAUDE.md, HANDBOOK, README, START-HERE, runbook A5.6. Existing clients: copy Logo.js and the siteName prop chain (SiteShell, NavigationContainer, StickyNav, both navbars, Footer).
- Git guardrail hook (F27, scripts/hooks/git-guard.mjs): a PreToolUse hook on Bash and PowerShell that blocks git push, reset --hard, clean -f (any flag set with f, or --force), branch -D (or -d --force), checkout . and restore . (any whole-tree pathspec: ., -- ., :/, *) whatever the command shape: git -C <dir>, global options, chained with ; && || | &, inside $( ) or backticks, through bash -c / powershell -Command / cmd /c / Invoke-Expression or a heredoc fed to a shell, quoted or escaped words, a full path to git.exe. Quoted text is an argument, so a commit message that mentions git push (heredoc or here-string too) passes. The deny message says why and that Jordan runs it himself (decision 0007). Bad input or a crash never blocks. The deny rules stay as a second layer and now also cover the plain reset --hard, clean -f, branch -D, checkout . and restore . forms. Docs: HANDBOOK (the hook card, scripts table, permissions table), CLAUDE.md working rules.

### Changed
- Button styles split into components/ui/buttonStyles.js (P3, decision 0026, superseding 0016 and the ButtonLink part of 0011): VARIANTS, BUTTON_BASE, hasArrow and Arrow in a plain module so server components can use them; ButtonLink imports them and is now starter code that clients never restyle. The STARTER TEMPLATE BUTTON marker moved to buttonStyles.js; npm run check reads it there (and still in ButtonLink.js for a project from before the split). Starter default tertiary-* = text link + arrow (O3), the arrow a CSS mask of the new public/images/icons/arrow-right.svg so it takes the text colour. /theme Step 4 restyles buttonStyles.js and swaps the arrow file (or maps tertiary to a boxed style and turns hasArrow off). Docs: /theme and /section SKILLs, reviewer, CLAUDE.md, HANDBOOK, README, START-HERE, docs/README, decisions README, /design's Buttons tab note. Existing clients: optional; copy buttonStyles.js, move their VARIANTS into it and replace ButtonLink.js.
- Privacy policy default text (F4), correct for a plain starter site: payments, postal address and order details, promotional messages, "enforce our terms" and the GDPR "contract" basis are gone (legal bases are now one short paragraph); the providers are named, each for its part: Vercel (hosting, Web Analytics), Sanity (content, contact form messages, image CDN), Resend (the notification email), Neon (visit records, deleted after 13 months). States no advertising use and no mailing list. The effective date stays the starter's, so check still warns until it's reviewed. /legal (C2) tailors it per client. Existing clients: copy the page and re-add anything their site does beyond the starter.
- Studio list "Form Submissions" renamed "Leads" (F12, sanity/structure.js, list item and list title; the leads.js comment follows). Every doc uses the labels the Studio ships: the "Edit Content" tool (sanity.config.js, unchanged), never "Manage Content", and the "Leads" list. Docs: runbook B5/B6, HANDBOOK (A5.6, B6), START-HERE (A5.6, hand-off), CLAUDE.md (leads rule), /schema SKILL, the cms-guide.html placeholder comment, check's off-machine list. Existing clients: rename the two titles in structure.js.
- Studio logo from the brand mark (F13): the rule is the square brand mark on a contrasting rounded square, never the wordmark (Studio shows it at 25 × 25). npm run icons now also writes public/cms/client-logo.png (128 px, the mark with rounded corners) from the same public/images/logos/brand-mark.png as the favicons, and points sanity/branding.js logoUrl at it while it is still the placeholder client-logo.svg (a logoUrl set by hand is left alone). check's Studio logo warning also fails when logoUrl points at a missing client-logo.png. Docs: runbook A5.6, HANDBOOK (A5.6, scripts table, check row, quick list), START-HERE, CLAUDE.md (scripts table, Studio logo rule), branding.js comment. Existing clients: copy scripts/icons.mjs and rerun npm run icons.
- Studio logo tile (finishes F13): npm run icons now checks the brand mark's corner pixels. A transparent mark is centred on a square filled with the first theme color (docs/style-guide/tokens.json: primary, the accent, secondary, tertiary, dark, light) that reaches 3:1 against 90% of the mark's visible pixels (WCAG 1.4.11), else white or the dark slot, whichever contrasts more; it prints the pick and warns on a fallback. A mark on a solid background is used as is. The tile goes into public/cms/client-logo.png (rounded corners) and app/apple-icon.png (square: iOS rounds it and showed transparency as black); favicon.ico and icon.png stay the mark as exported. New scripts/lib/brandTile.mjs (the compositing, testable on its own) and scripts/lib/color.mjs (normHex, luminance, contrast, mix, firstContrasting), now shared with npm run theme's email accent. The only ask of the designer is "export the square mark (icon only, no wordmark) as a PNG". Docs: runbook A5.6, HANDBOOK, START-HERE, CLAUDE.md (Studio logo rule, scripts table), branding.js comment.
- Lead titles: the contactForm document type's title "Contact Form Submission" is now "Lead" (title only: the _type stays contactForm, existing data is untouched), and the client notification heading (contactConfig.messaging.clientNotificationHeading, a code constant, not a Sanity field) is "New lead from your website", in the email preview data too.
- Resend login on a plus address (F14, R2; decision 0027 supersedes 0020): there is no catch-all on latzwebdesign.com, so the client's Resend account is signed up as <user>+<slug>@latzwebdesign.com. new-client reads LATZ_EMAIL_USER (an environment variable, like LATZ_CLIENTS_DIR) and prints the exact address in its header and next steps; unset, it warns, prints <you>+<slug>@latzwebdesign.com and shows the PowerShell line `[Environment]::SetEnvironmentVariable('LATZ_EMAIL_USER', '<you>', 'User')` (the same form README uses for LATZ_CLIENTS_DIR; README, runbook A2, START-HERE, HANDBOOK and decision 0027 say the same). Every doc and message now says: live forms always go to the client's inbox; the plus address is only the Resend login and the inbox for test submissions during the build. Docs: runbook A2 (signup and CLIENT_EMAIL during dev), B3, B6 and gotchas, HANDBOOK (A2, B6, glossary entry, new-client row, troubleshooting), START-HERE, README (prerequisite), CLAUDE.md sender rule, check's --launch message, contact.js and email-domain comments, spec 07.
- new-client deletes Sanity's default CORS origin (F15, R1): every new Sanity project gets http://localhost:3333 (the standalone Studio's port); this Studio is embedded at localhost:3000/latz-studio, so new-client runs `sanity cors delete http://localhost:3333 --project <id>` right after creating the project (no prompt when the origin is given). Not there: an ✓ saying so; any other failure: a warning to delete it in sanity.io/manage. Docs: runbook A1 (CORS list, expected output), README, HANDBOOK new-client card.
- new-client output (F16, R1): the "not on main" and "uncommitted changes" warnings are repeated above "Done." so they can't scroll past; printed paths use forward slashes; the next steps end with "Fill in docs/build-plan.md from the A0 plan". Docs: runbook A1, README, HANDBOOK new-client card.
- Build plan check (F17): npm run docs reports a build plan whose marker line is gone but that still has <...> fill-in slots (new status placeholders, listed in the output and in --json buildPlan.placeholders; code spans and HTML comments are skipped). npm run check warns while docs/build-plan.md is missing, still the template or has placeholders, and check -- --launch blocks. /schema reads a plan with placeholders and asks about the open slots that matter. Docs: runbook A0 and B4, HANDBOOK (A0, check rows, scripts table), CLAUDE.md (scripts table, pre-launch), /schema SKILL.
- check -- --launch counts leads (F18): with SANITY_API_TOKEN it counts every published lead and reports "N leads, 0 public"; with no lead at all it blocks with "no leads yet: send one test submission" (an unauthenticated query finding none proved nothing when there were none). The root-ID check is unchanged. Docs: runbook A2 (send and keep one test submission) and B4, HANDBOOK (B4, check rows), CLAUDE.md.
- Seed notes (F19): only `_todo` is open work. check and report count only `_todo`; any other note (`_note`, ...) is listed under "Notes in docs/seed/" and never warned about. scripts/lib/seed.mjs gains readSeedNotes ({ todos, notes }); countSeedNotes now counts `_todo` only. Docs: HANDBOOK (glossary, check row), CLAUDE.md, seed.md.
- Real business name (F20): check's "CLIENT_NAME replaced" becomes "real business name set" (branding.js studioTitle and contact.js branding.name not the placeholder or blank), and check -- --launch compares both with SEO Settings → Site Name (unauthenticated query, case and spacing ignored, names never printed). Docs: runbook A5.6 and B4, HANDBOOK (B4, check rows), CLAUDE.md.
- Expected starter result (F21): every check result has an id; scripts/lib/check-expected.json lists the ids the starter itself fails (5 blockers, 14 warnings today). In the starter (package.json name latz-starter, without --launch) check prints "matches the expected starter result" or names each new or gone item. A starter change that moves the result updates the file in the same commit. Not wired into bump yet. Docs: HANDBOOK (check row), CLAUDE.md (Pre-launch).
- Seed refuses empty Portable Text blocks (F22): any { _type: 'block' } with no child span text is a problem ("<file>: <field path>: empty Portable Text block ... in document "<id>" (<type>)") and nothing is written, instead of a blank paragraph landing in Sanity. Full Portable Text seeding comes later (B18). Docs: seed.md (Rich text row), HANDBOOK A5.4.
- Seed docs (F23): one bad file stops the whole run, by design (seed the good ones by name); a collection file never takes a page slug (services.json is the services page, the items go in service-items.json); field names come from the literal name: '...' in the schema files and partials/, so a name built by a helper is reported as not in the schema and skipped. Docs: seed.md, HANDBOOK A5.4.
- email-domain prints registrar-ready records (F24, R5): one block per record (Type, Name, Priority for MX, Data), the name always relative to the client's domain (send.mail, resend._domainkey.mail, rsend.mail, whichever form Resend returns), with the record count, the shortest-TTL note, "keep the client's DMARC, never a second _dmarc" and the two nslookup checks. The "part before the client domain" hint is gone. Runbook A6 lists the 4 records, says to enter them exactly as printed and that verification takes under a minute to an hour. Docs: runbook A6, HANDBOOK (A6 card), START-HERE A6, README A6.
- DNS rule (R6): after any DNS change, nslookup -type=TXT <domain> and _dmarc.<domain> against 8.8.8.8 must return the SPF and DMARC; never trust the registrar screen or its presets (add root SPF, _dmarc and a null _domainkey as custom TXT records); delete a leftover wildcard CNAME before launch. Docs: runbook A6 (new step 3) and B3 item 1, HANDBOOK (A6, B3), START-HERE (A6, B3), README (A6, Part B).
- [form-guard] lines say which way they went (F25): every block logs blocked:true with its reason, and a scored request that still passes logs blocked:false with its score and reasons (it logged reason: score-passed, which read like a block). Docs: HANDBOOK (spam guard), spec 10 (S10).
- Node pinned to 24.x (F26, R3; decision 0028 supersedes the engines line of 0002): package.json and package-lock.json `"engines": { "node": "24.x" }` (was `>=22.12`, which Vercel built on its newest Node, 26), .npmrc engine-strict stays, new-client refuses any Node but 24. Vercel follows engines, so A4 sets nothing. Runbook A4: env vars land in Production and Preview (what the import screen sets; Development isn't needed), CRON_SECRET is set there once and B2 points back to it, never an empty DATABASE_URL, Deployment Protection is labelled Standard Protection (was Only Preview Deployments, also at B3), new step 9 Node. check's by-hand list follows (Production and Preview, Standard Protection). Docs: runbook A4, B2, B3; START-HERE (machine check, A4, B2, B3, troubleshooting); HANDBOOK (glossary, A4, B2, B3, the Node catch, troubleshooting); README requirements and Part B; decisions 0002, 0028 and index.
- Runbook corrections from the rehearsal (R4, R7-R11): A5.6 split into sub-steps, with the business name (new-client already set it), the emails' theme colors, full home titles and the Default OG Image (R4). B2 follows Neon's real screens: no compute setting on Vercel's screen (Default compute 0.25 CU checked in Neon's console; Free = 100 CU-hours per project, matches spec 07), Resource Name <slug>, Connect a Project with All Environments and both deployment branches unticked, Sensitive off, ~30 variables with the unused credentials marked Sensitive at launch, the Lakebase name and the D.C. = AWS US East 1 region mapping (R7). B3: Add Domain types only www.<domain> with "Redirect apex to www", the project's own DNS values, Squarespace Defaults deleted first and no trailing dot, CLIENT_EMAIL never any @latzwebdesign.com address, no separate redeploy (R8). B4: the launch caches moved here from B3, after a fail test (revalidate 10, then another non-300 value, both block), then commit and push, which deploys B3's env changes (R9). B5: the second Neon query reads the newest converted session, with the expected events (page, click "cta: <text> (navbar)", form_start, lead); Vercel custom events skipped on Hobby (R10). B1 marked unverified until the first real client (R11). New /design host checks: A4 step 10 (loads on the preview) and B5 step 5 (404 on the live domain), since F8 is untested on a real host. README A4 said Production, Preview and Development: now Production and Preview, like the runbook (left over from R3). check's by-hand list follows (Neon settings, the two /design checks). Docs: runbook 09 (A4, A5.6, B1-B5, gotchas), START-HERE, HANDBOOK (A4, A5.6, B1-B5, launch checklist), README (A4, A5.6, Part B), CLAUDE.md (cache line).
- Session rules (R13): Remote Control approvals are plain Allow only, never Always allow; a Jordan-only command approved from the phone counts as Jordan running it if he reads the exact command first; Windows sleep Never when plugged in and lid "Do nothing". The runbook has no session-rules section, so they live in CLAUDE.md Working habits and HANDBOOK Working habits; README points there.
- Spec 10 wording (R12): the Dec 4 decisions B1/B2 are labelled 0019/0020 (they clashed with runbook steps B1/B2); the S1/S2 test needs a failing Sanity read (offline or a wrong project ID), not blanked keys; S4 is a code-level scoreSubmission test, since the default form has no select field.
- Dynamic-route pattern (P2) in .claude/skills/schema/patterns.md: guarded generateStaticParams (sanityClient?.fetch), notFound() on a missing document, the title fallback left to BPM (detail query projects title). /schema SKILL Phase 3 and CLAUDE.md known gotchas say the same.

### Fixed
- Legal pages markup (F5): the privacy policy had no h1 (an h4 title, h6 sections) and used classes the theme doesn't define (mb-md, py-sm, lg:px-md, mb-sm, text-paragraph-sm, text-blue-light: they applied nothing). Both legal pages now have one h1, h2 sections (styled with .text-subheading so they read as section titles), only the starter classes /theme always builds (text-paragraph, text-caption, text-subheading) and the real spacing scale, inside PageContainer like every page.
- 404 inside a page (P1): notFound() in a site page rendered the root app/not-found.js, which brings its own SiteShell, inside the (site) layout's: nav and footer twice. New app/(site)/not-found.js renders only the shared components/layout/NotFoundContent.js (the 404 copy now lives there); the root 404 keeps the shell for unmatched URLs. InsightsCapture also reads NotFoundContent's data-insights-not-found marker, so both 404s record not_found, never a page view. Docs: CLAUDE.md, README tree, spec 07. Existing clients: copy the four files.
- Collection SEO title (O2, part of F3): buildPageMetadata, when called with params (a dynamic route), falls back to the item's own title (stegaCleaned) when it has no SEO title, never the site default; openGraph.title follows. Static pages unchanged, on purpose (a singleton's title is its Studio name).
- Site metadata from NEXT_PUBLIC_SITE_URL (F1): new utils/seo/siteUrl.js (SITE_URL: the env var, else Vercel's VERCEL_URL, else localhost; absoluteUrl()). metadataBase comes from it in app/(site)/layout.js and app/layout.js (the root one too: app/opengraph-image.jpg resolves in the root segment, which is what the build's "metadataBase ... not set, using localhost:3000" warning was about; gone). The site layout always returns the title template, default title and description, also while SEO Settings is empty (it returned {} until Site URL was filled in). SEO Settings' Site URL field is removed (one source for the address; an old dataset shows "Unknown field siteUrl": remove it in Studio), FETCH_SEO_SETTINGS_QUERY drops it, the document preview shows the Default Title. A Title Template still on the Studio's '%s | Site Name' initial value counts as unset ('%s | <siteName>'). check: a launch item that the layout and JSON-LD read SITE_URL, not seo.siteUrl. Docs: runbook B3/B4, HANDBOOK B3, CLAUDE.md, seed.md, README, START-HERE.
- Home title (F2): BPM gives '/' the home SEO title or SEO Settings' Default Title as an absolute title (the template is never added to home), and any page with no title of its own the Default Title whole (it was templated: brand twice). Studio descriptions (Default Title, Title Template, seoField Page Title) say the home title is a full title, brand included. Docs: runbook A5.6, HANDBOOK A5.6, README.
- Metadata gaps (rest of F3): BPM sets the whole openGraph and twitter blocks on every page (Next replaces them per segment, so pages lost og:site_name/og:type and kept the default twitter:title): og:url = the slug (absolute through metadataBase), og:title and twitter:title = the same full title as <title>, twitter creator and image. No og:image/twitter:image tag with an undefined URL any more. BPM takes a fixed title for pages with no Sanity document: the legal pages now have a title, canonical and og:url. JSON-LD url = SITE_URL and logo = the brand logo (public/images/logos/business-name.png, absolute), not the OG image or null. Docs: CLAUDE.md, patterns.md, runbook A5.6/B3. Existing clients: copy siteUrl.js, buildPageMetadata.js, both layouts, buildOrganizationSchema.js, the seoSettings/seoField descriptions and the query line; add generateMetadata to the legal pages.
- OG image: one rule, always set (F28). No page had an og:image: app/opengraph-image.jpg is file-based metadata of the root segment only, and the (site) layout's and every page's openGraph object replaced it whole, so only a Sanity image ever showed. New utils/seo/ogImage.js (resolveOgImage), used by BPM and the (site) layout only: page SEO image → SEO Settings Default OG Image → public/images/og/default-og.jpg (the starter's artwork, moved out of app/ and cropped to 1200x630). Dynamic routes pass itemImage to BPM: item SEO image → item main image → SEO Settings → default. Sanity images are served at 1200x630, cropped around the hotspot (w/h/fit=crop/crop=focalpoint/fp-x/fp-y, JPEG), so ogImage is projected ogImage{ asset->{url}, hotspot } (4 page queries, the SEO Settings query, new-page's template). twitter:image is no longer set: Next copies og:image into it. check: a launch item that no app/opengraph-image.* or twitter-image.* file is back; a warning while default-og.jpg is the starter's, and under --launch a blocker unless SEO Settings has a Default OG Image (unauthenticated Sanity query, a boolean only) or the file was replaced. Docs: runbook B3/B4, HANDBOOK B3/B4/check rows, CLAUDE.md, patterns.md (itemImage), seoSettings/seoField descriptions. Existing clients: copy ogImage.js, buildPageMetadata.js, app/(site)/layout.js and the query lines; move app/opengraph-image.* to public/images/og/default-og.jpg (1200x630).
- Two favicon tags (F28): app/favicon.ico (file-based) plus icons: { icon: '/favicon.ico' } in app/(site)/layout.js. The icons key is gone; it also made Next ignore app/icon.png and app/apple-icon.png. Favicons are files only (npm run icons). check: launch items for the set (favicon.ico not the starter's, by hash; icon.png and apple-icon.png present) and for an icons key in either layout. Docs: runbook A5.6/B4, HANDBOOK, CLAUDE.md.
- Page cache at launch (F29, O7): pages revalidate every 10 s and fetchContent caches published content for 10 s while building; at launch all are raised to 60 (runbook B3 item 6, next to the SEO cache at 300; the lowest value in a route wins). check -- --launch blocks while any app/(site) page or layout, or fetchContent, is below 60 and lists them. Webhook revalidation stays Later. Docs: runbook B3/B4, HANDBOOK B3/B4/check rows, CLAUDE.md, fetchContent comment.
- Dev pages by host, not NODE_ENV (F8, spec 16 S4): /design and the floating ✦ badge showed on every host, the client's live domain included. New data/config/designHosts.mjs (isDesignHost: localhost, 127.0.0.1 and *.latzwebdesign.com except www) is the one rule: app/(site)/design/layout.js reads the request host and calls notFound() elsewhere (/design and /design/checklist now render per request; the site's pages stay static), and DesignSystemBadge decides in the browser with useSyncExternalStore (hidden in the server render), so SiteShell never reads the host. *.vercel.app counts as live. /handbook and /start-here stay dev-only (NODE_ENV). check: a launch item that the layout gate, the badge gate and the dev-only routes are in place, and under --launch that the site URL's host (www and apex) is not a design host. Docs: runbook B4, HANDBOOK B4/check row/launch list, CLAUDE.md (tree, Pre-launch), README, START-HERE. Existing clients: copy designHosts.mjs, the design layout and DesignSystemBadge.js.
- Checklist removal without dead links (F9, O6): ProjectChecklist.js moved from components/design/ into app/(site)/design/checklist/, so deleting that one folder at launch removes both. next.config.mjs sets DESIGN_HAS_CHECKLIST while the page exists, and /design shows its "Project setup checklist" link only then (read at dev start and build: after deleting the folder with npm run dev running, restart it). /schema SKILL: the checklist line names the folder and says never to link it from elsewhere. Docs: /schema SKILL, runbook B6, HANDBOOK B4/launch list, CLAUDE.md, README, START-HERE. Existing clients: move the file, fix the page's import, copy the next.config.mjs and /design page lines.
- Dead revalidate exports removed: Footer.js, NavigationContainer.js and lib/gallery/GalleryContainer.js exported `revalidate = 10`, which Next ignores outside page and layout files (they are cached by the page that renders them). check's page-cache scan already read only pages and layouts; its comment now says why. The docs give the reason for both launch numbers: pages 60 s (a client's edit shows within a minute), SEO Settings 300 s (rarely changes). Docs: runbook B3 item 6, START-HERE B3 (now lists the page cache too), HANDBOOK B3, CLAUDE.md. Existing clients: delete the three lines.
- Contact emails in the client's colors (F10): the notification and auto-response were hardcoded #3C084D / #FFFDF9 (the old starter purple and cream) whatever the theme. npm run theme now writes emailColors in a new @gen:emailColors region of data/config/theme.js from tokens.json: background = light, text = the heading color, accent = the first of accentColor, primary, headingColor with 4.5:1 against white (it sits under white button text; the script prints which slot it took), surface and textMuted mixed from those; it flags email text below 4.5:1 on the background. contactConfig.branding.colors and the email preview data read it. A project without the region is skipped with a warning, not a failure. The starter's values come from the starter palette. The runbook's B3 line "email branding comes from here" is corrected: of the emails' look only the logo comes from SEO Settings (with the name, phone and email they show). Docs: runbook A5.6 (check one test email, HTML and text) and B3, HANDBOOK (B3, /theme step), START-HERE, CLAUDE.md (scripts table, Contact form), /theme SKILL. Existing clients: add the emailColors block to data/config/theme.js, point contact.js colors at it, rerun npm run theme.
- Plain-text email (F11): Resend got only the HTML and made the text part itself, running words together ("...comCall Jordan Latz"). New emails/plainText.js builds both emails' text (one field per line, the message under its label with its own line breaks, radio/select labels, the auto-response closing's <br/> as a line break), passed as Resend's text. CLAUDE.md: change the text builder with the HTML email. Existing clients: copy plainText.js and the two text: lines in pages/api/submitContactForm.js.
- Known: NotFoundContent keeps min-h-[70svh] (pre-existing arbitrary value), revisit with the theme work.

## 1.7.1 (2026-12-04)

### Added
- Runbook step A0, plan the build (before A1 and the proposal): every page and feature marked Standard (the starter covers it) or Custom (extra forms, payments such as Square, e-commerce such as Shopify, booking, embeds or APIs, member areas), with data ownership, the client's accounts and third-party fees, env vars, lead and tracking impact, and the manual pre-launch checks. Template at docs/build-plan.md (placeholders only; its first line is a build-plan: template marker, deleted once filled in), shipped to every client by new-client. npm run docs reports the build plan as filled, still the template, or missing (informational, never an error; buildPlan in --json). /schema reads it and the CLAUDE.md summary; when it's missing or still the template it asks whether the site has custom pieces before the analysis; the analysis gets a Custom items item (data ownership: by default Sanity keeps only a third party's handle or ID plus editorial fields, unless the plan says otherwise and why; extra lead forms through the contact API path; non-lead conversions; ignoredReferrers; env vars and manual checks). check -- --launch does not read the plan yet.

### Changed
- Docs: runbook 09 (A0 section, header, step IDs A0-A6, A5.6 points to the build plan's off-site domains), CLAUDE.md (A0 in the per-client order, a Build plan slot in the Client project section, npm run docs row, docs/build-plan.md in the tree), START-HERE (A0 card, A5.1), HANDBOOK (A0 card, flow, A5.1, /schema, npm run docs, quick reference), README and docs/README. Existing clients: copy docs/build-plan.md and the /schema skill changes by hand if wanted.
- Runbook 09 A1 and START-HERE A1: the expected new-client output is `✓ latz-starter v<version> (<commit>)`, the version in the starter's package.json, instead of a hardcoded version that went stale on every bump.

## 1.7.0 (2026-12-04)

### Added
- npm run email-domain (scripts/email-domain.mjs): at final review adds mail.<domain> to the client's own Resend account (signed up as <slug>@latzwebdesign.com, full-access key) and prints the DNS records; --verify writes contactConfig.email.fromDomain once Resend says verified. Idempotent, refuses latzwebdesign.com, resend.dev and vercel.app, refuses to run in the starter. npm run check -- --launch (runbook B4): every launch item blocks (attribution, cta_click, cleanup cron, DATABASE_URL, CRON_SECRET, journey store, honeypot not f_starter, https site URL), plus www site URL (not the preview subdomain or vercel.app), CLIENT_EMAIL not @latzwebdesign.com, email.fromDomain set and verified in Resend, an unauthenticated contactForm query on api.sanity.io finds none and the editor token finds no root-ID lead, privacy effective date not the starter's, fetchSeoSettings revalidate raised to 300. Allowed for Claude (Bash + PowerShell); email-domain is Jordan's. From the 1.6.2 pre-client audit (docs/specs/10).

### Fixed
- Leads are no longer publicly readable: pages/api/submitContactForm.js creates them with a path ID (leads.<uuid>), private even in a public dataset; Studio has no Create or Duplicate for contactForm (new sanity/leads.js, wired in sanity.config.js) since Studio only makes public root IDs. The contact form sends from contactConfig.email.fromDomain; empty = test mode (onboarding@resend.dev, notification only, auto-response skipped and logged; CLIENT_EMAIL = the Resend account's login email during dev). Every Resend result is checked ({ data, error } never throws): one [contact-email] line per failure, addresses masked. The route returns 500 with the contact-us-directly message when neither the email nor the Sanity save worked, and falls back to contactConfig.branding when seoSettings can't be read. Spam score: weak signals (blank message, one-word name, first select options) add at most 1 together, so they never block alone. [form-guard] lines no longer log IP or user agent. npm run check requires SANITY_API_TOKEN. .env.neon is denied to Claude. Under DNT/GPC the form no longer sends the pages viewed (matches the privacy policy).

### Changed
- Minor fixes from the audit: a 404 landing keeps its UTMs/click ID (captureTouch exported from browserStore, called by InsightsCapture); journey batches sent early at 25 events (stays under the 16kb collector limit); a token rejected as too old or too new gets one automatic retry with a fresh token (the API answers retry: true, never the reason); the notification time zone is contactConfig.email.timeZone; no replyTo or auto-response when the lead gave no email; footer clicks are located before header/nav; check warns while the privacy date is the starter's; new-client's next steps describe the per-client Resend account. CLAUDE.md and HANDBOOK.html: rows for npm run check -- --launch and npm run email-domain. Existing clients: apply by hand (path IDs, Studio rules, fromDomain block, Resend checks).
- Docs (pass 2, driven by runbook 09): one step numbering everywhere, the runbook's A1-A6 (build A5.1-A5.6) and B1-B6, in START-HERE, HANDBOOK, README and CLAUDE.md. Runbook 09 for 1.7.0: per-client Resend account at A2 (CLIENT_EMAIL = <slug>@latzwebdesign.com during dev), dev preview on <slug>.latzwebdesign.com instead of vercel.app (A4), new A6 sending domain (npm run email-domain), preview domain removed before the transfer (B1), www canonical, CLIENT_EMAIL switch, preview CORS origin removed and SEO cache 300 (B3), npm run check -- --launch at B4 after the transfer, Neon and domain, Neon 0.25 CU / scale-to-zero, CMS guide Leads section (B6). CLAUDE.md: leads only from the API with leads. IDs, never re-enable Create/Duplicate for contactForm; sender test mode. Decisions 0019 (private lead IDs), 0020 (per-client Resend account), 0021 (CORS + preview subdomain, supersedes 0006), 0022-0025 (supersede 0005, 0015, 0017, 0018); old records changed only in their Status line. Spec 07: 1.7.0 fixes folded into Phase 1 as built. Spec 10: as-built notes and the Pass 1b list. README/HANDBOOK: all four pages/api routes, sanity/leads.js and sanity/components, full .env.local list, allow/deny lists match .claude/settings.json (check -- --launch, insights-db -- --dry-run, .env.neon), remove-page deletes section components, only the sitemap falls back to example.com. docs/README lists docs/specs/. 1.6.2 dated Dec 3.

## 1.6.2 (2026-12-03)

### Changed
- Setup and launch split into Part A, development on Jordan's Vercel Hobby account with no Neon, and Part B, launch on the client's Vercel Pro team, where Neon is added after the project transfer (integrations don't move with a transfer). START-HERE (A1-A8, B1-B6), HANDBOOK (flow, step 1b dev project, step 12 launch, glossary, scripts, troubleshooting), README and .env.example follow docs/specs/09-client-setup-runbook.md. The Neon-during-setup messages in check.mjs, new-client.mjs and insights-db.mjs are reworded to match; a missing DATABASE_URL stays a warning in npm run check.

## 1.6.1 (2026-12-03)

### Fixed
- Client Insights fix round from the insights-test run. Honeypot (decision 0017): Chrome autofill filled company_website and real leads were silently dropped; new-client now writes a random per-client name (f_ + 6 chars, no autofill words) over the starter placeholder f_starter, label 'Leave this field empty', inert wrapper, data-1p-ignore/data-lpignore/data-bwignore/data-form-type opt-outs; npm run check blocks an autofill word in the name or label or a non-inert honeypot and warns on the placeholder. A honeypot fake success no longer pushes the journey lead event (only result.data?._id does), so the session isn't marked converted. A new campaign in an open tab (different UTMs, click ID or external referrer) flushes the buffer and starts a new session (new ID, path reset), as do 30 idle minutes; the lead carries the new session ID. Ignored referrers never start a session or replace last touch: the site's own hostnames (NEXT_PUBLIC_SITE_URL + Vercel URL vars, via next.config.mjs), this project's *.vercel.app URLs, localhost, and data/config/insights.js ignoredReferrers (new, starts with calendly.com). The same path is never recorded twice in a row (replaces the 1 s window; 404s too). API handlers no longer return res.status().end() (collect, cleanup, submitContactForm, formToken 405s). Footer renders SEO Settings phone/email as tel:/mailto: links (data-track-location footer). Studio: a formFieldSuspense plugin, first in plugins, wraps every field in Suspense (Sanity's always-on comments plugin registers lazy field/input components; comments can't be removed from the config), and /latz-studio renders StudioGate, which shows 'Studio needs site data allowed for this domain' in place of the localStorage SecurityError. Seed summary counts a draft-only fill as updated.

### Changed
- Setup docs from docs/specs/09-client-setup-runbook.md (new in the starter): START-HERE steps 8-14 and HANDBOOK step 12 rewritten (accounts, new-client checks, .env.local, GitHub, Vercel import with the Optional Integrations screen: Neon Add, Sanity Skip, Resend Skip; Neon settings: D.C. region, Better Auth off, Realtime off, Free, all three environments, no prefix, the DATABASE_URL conflict fix; insights-db; redeploy; NEXT_PUBLIC_SITE_URL; Deployment Protection = Only Preview; Sanity CORS; SEO Settings; domain; npm run check; live check with the two Neon queries; hand-off; gotchas). No empty DATABASE_URL line in .env.example/.env.local and never copied into Vercel (it blocks the Neon integration): Neon's integration creates it; copy it by hand or via vercel env pull .env.neon, never pulled into .env.local (.env.example, insights-db, check, README, CLAUDE.md, decision 0018). npm run check connects to the journey store and reports table names and the session count (never the URL; warns, never blocks), blocks an unset NEXT_PUBLIC_SITE_URL and warns when it isn't the live https URL; new-client warns without --domain. Decision 0018: sessions, ignored referrers, setup, and Vercel Cron Jobs to Schedules (beta) planned, vercel.json unchanged. Existing clients: apply the 1.6.1 runtime patch and set a random honeypot name by hand.

## 1.6.0 (2026-12-03)

### Added
- Client Insights Phase 1 (decision 0018, spec docs/specs/07): first-party, cookieless tracking. components/analytics/InsightsCapture.js (in SiteShell) records first touch (localStorage, 90 days), last touch and the session path (sessionStorage) from UTMs, gclid/fbclid and the external referrer; the contact form sends them and pages/api/submitContactForm.js cleans them (utils/insights/cleanAttribution.js) and saves firstTouch, lastTouch, journey, submittedFrom, sessionId and status on the lead. contactForm schema: Lead / Status (status New/Contacted/Won/Lost, value, notes) / Source (read-only, JourneyLine input) groups. Vercel custom events within the Pro 2-property limit: cta_click, phone_click, email_click (one delegated listener), form_start, not_found, server-side lead_submitted {source, campaign}. Journey collector pages/api/insights/collect.js batches (sendBeacon) every visit into the client's own Neon Postgres (DATABASE_URL; per-event UUID dedupe, converted upsert, bot and burst filter, no IP/UA stored, DNT/GPC honored, fails silently). npm run insights-db creates the tables (--dry-run prints the SQL). vercel.json runs pages/api/insights/cleanup.js monthly (CRON_SECRET) to delete journeys older than 13 months. New dependency: @neondatabase/serverless 1.2.2.

### Changed
- ButtonLink and the navbars send one cta_click {label, location} instead of 'CTA Click - …' events (3 properties, over the Pro limit). ButtonLink's event prop is now the click location (optional; else data-track-location, the nearest Section id, or header/footer). Privacy policy: sections 1, 4 and 6 describe the cookieless analytics, attribution on inquiries, in-visit journeys, DNT/GPC and 13-month retention. npm run check: InsightsCapture in SiteShell (blocker); attribution saved, no old CTA events, cleanup cron, DATABASE_URL and CRON_SECRET (warnings); two new off-machine items. new-client generates CRON_SECRET. Docs: CLAUDE.md (Client Insights section, insights-db rule), HANDBOOK.html (glossary, scripts, checks, launch), README, START-HERE, .env.example, cms-guide placeholder note (teach lead Status). Existing clients don't get this automatically: it is for new clients (spec scope).

## 1.5.0 (2026-12-03)

### Added
- Contact form spam guard (decision 0017): honeypot (contactConfig.spam.honeypotField, fake success), signed timer token from the new pages/api/formToken.js (FORM_TOKEN_SECRET, 2 s to 2 h old, refreshed hourly while the form is open), strict field cleaning and a spam score that blocks with a real 'contact us directly' error, all in utils/spam/formGuard.js. No outside service. Each block logs one [form-guard] line. Body capped at 20kb. new-client generates FORM_TOKEN_SECRET; npm run check blocks on a missing secret, a honeypot name that matches a real field, or a ContactForm.js without the honeypot. Ported from Premier Federal Logistics.

### Changed
- Docs: CLAUDE.md (Contact form, Pre-launch), HANDBOOK.html (Spam guard glossary entry, step 1, check table), README and START-HERE (secret already filled in, copy it to Vercel; wait a few seconds before a test submit). Existing clients port it by copying utils/spam/formGuard.js, pages/api/formToken.js, the guard block in submitContactForm.js and the SubmitContactForm.js/ContactForm.js changes, adding contactConfig.spam, and putting a fresh FORM_TOKEN_SECRET (any long random string) in .env.local and Vercel.

## 1.4.3 (2026-12-03)

### Changed
- `new-client` without `--dir` creates the client at `<LATZ_CLIENTS_DIR>/<current year>/<client-slug>` when that environment variable is set (creating the year folder if needed). Not set: next to the starter, as before. `--dir` always wins. It prints the folder, and why it chose it, before copying.
- `/promote` setup uses the starter's full path in `permissions.additionalDirectories` (`C:/LatzWebDesign/CODE/Client-Code/latz-v2/latz-starter`): clients no longer sit next to the starter (promote skill, README, HANDBOOK, START-HERE).
- `LATZ_CLIENTS_DIR` documented in README (requirements and new client), START-HERE (step 1), HANDBOOK (new-client card, scripts table, glossary) and the `new-client` header. HANDBOOK names the starter folder `latz-starter`.

No dependency changes. Existing clients: to run `/promote`, put the full path in `.claude/settings.local.json`.

## 1.4.2 (2026-12-03)

Handbook: one plain-language explanation of how the whole system works and why. No change to the production site, Studio or dependencies (the new `/handbook` route and Home link are dev-only).

### Added
- `HANDBOOK.html`: the big picture (starter vs client, who does what), glossary, the per-client flow step by step, a card per skill, the reviewer and lint hook, every script, checks and what each proves, safety rails, how the system improves, working habits (including which model for what), troubleshooting, quick reference, the ideas behind it. Self-contained, sidebar contents, works on a phone, prints cleanly. Ships with every client.
- `app/handbook/route.js`: serves it in dev at `localhost:3000/handbook` (404 in production, noindexed), like `/start-here`. Dev-only "Handbook" link next to "Start here" on the Home placeholder.
- `npm run bump` warns (never fails) when `HANDBOOK.html` doesn't mention a skill in `.claude/skills/` or an npm script in `package.json` (`scripts/lib/handbook.mjs`).

### Changed
- `CLAUDE.md` working rule: when a skill, script, hook, permission or flow step changes, update `HANDBOOK.html` in the same change.
- `README.md`: "How it works" section linking the handbook; commands table lists `npm start`, `npm run sitemap`, `check-icon` and every script's flags; settings summary lists every allow and ask rule; tree shows the dev-only routes and the two HTML guides; "Changing the starter" uses `npm run bump`.
- `START-HERE.html`: points to the handbook; links work from the dev server and from the file on disk.

### Fixed
- Docs said an old system Node leaves the lint hook "silently" dead. Below Node 18.18 it says "lint hook skipped"; it is silent only with no usable Node (README, START-HERE, decision 0002).
- START-HERE said `remove-page` "asks first". The script runs straight away; only Claude's permission rule asks.
- `CLAUDE.md` now lists every script that refuses to run in the starter (`theme`, `new-page`, `new-section`, `remove-page`, `seed`), matching decision 0010.
- START-HERE troubleshooting covers an untrusted folder (settings and the lint hook ignored).

## 1.4.1 (2026-12-03)

Fixes from the 1.4.0 audit. Buttons now come from each client's design instead of a menu of kits, and the flow prompts less. No dependency changes.

### Added
- Decision record `0016`: button styling comes from the client's design; kits removed and why.
- `/theme` step 4: reads the buttons in the style guide, restyles `ButtonLink`'s `VARIANTS` and base classes to match (same six variant names), deletes the `STARTER TEMPLATE BUTTON` marker, and pauses for review at `/design`.
- Shared components: `/schema`'s analysis proposes one shared component per pattern that repeats in 2+ sections; the approved list goes in the client `CLAUDE.md` "Client project" section; `/section` builds each in `components/ui/` the first time it's needed and reuses it after.
- `new-section` warns when the section has no screenshot (`report` won't see it).
- `new-client` prints the branch it copies and warns when it isn't `main`.

### Removed
- The four button kits (`components/design/button-kits/`) and the `/design/buttons` page, with every link and doc reference to them.

### Changed
- Per-client flow (`CLAUDE.md`, README, START-HERE): `/theme` covers colors, type and buttons. `npm run check`'s button blocker reads "ButtonLink styled for this client (run /theme)". `/design` still previews the variants.
- Permissions: `CLAUDE.md` working rules say to run commands with the Bash tool, exactly as written (nothing appended or chained), and `/review` says the same. `settings.json` adds PowerShell copies of the allow and ask rules, `npm run seed -- --init *` (local file only, noted in 0014) and `git show *`.
- `.npmrc`: `engine-strict=true`, so `npm ci` refuses an old Node.
- `/design/checklist` is cut down to what START-HERE doesn't cover and links to `/start-here`; README points at START-HERE.
- `/promote` lists how to port each `/retro` house-rule form (lint rule, script check, reviewer item, `CLAUDE.md` line, decision record renumbered to `00xx`, permission rule), and notes the lint hook doesn't run on starter files.
- `/section`: both destructuring forms spelled out (standalone `data || {}`, compound `data?.page || {}`), Home's page path, and removing Home's whole placeholder `<Section as='header'>`.
- Decision records: 0005 (draft-mode route uses the viewer token), 0008 (`/retro`), 0009 ("no Unix-only tools"), 0010 (`/retro`, `seed`, `theme` guards), 0011 (ButtonLink styled in `/theme`).
- `CLAUDE.md` says the claude.ai `reference/` and `claude/` docs are outside the repo. `docs/README.md` "Who reads what" lists `report`, `/review`, `/retro`. README says `bump-version.mjs` is removed from clients too.
- 1.4.0 CHANGELOG entry now lists START-HERE, `/start-here` and the dev-only Home link.

### Fixed
- `/theme` and `scripts/theme.mjs` no longer point at `reference/style-guide-config-generator.md`, which isn't in the repo.
- `new-section` places a section in screenshot order (before the first later section already on the page), not always at the end.
- `npm run check` matches only the quoted `'CLIENT_NAME'` value, not comments; the `contact.js` comment no longer contains it.
- `npm run theme` refuses to run in the starter, like the other file-writing scripts.
- `/schema` no longer tells Claude to "fix" the starter-owned `buildPageMetadata.js`.
- `report` no longer flags `const { page, <collection> } = data || {}` on a compound query; it flags only destructured names that aren't the query's top-level keys.
- START-HERE says to remove only `/design/checklist` at launch (`/design` stays).
- `new-client --skip-sanity` no longer lists the Sanity CORS and invite steps.
- `emails/previewData.js` uses a `YOUR_PROJECT_ID` placeholder instead of a real-looking Sanity project ID.
- `/design/checklist` had the wrong logo path.

## 1.4.0 (2026-12-02)

The rules and the checks live in the repo now: why things are the way they are (decision records), what actually got built (a report read from the files), lint errors caught right after each edit, a separate read-only reviewer, and an end-of-session retro that turns corrections into rules. No change to the production site, Studio or dependencies (the new `/start-here` route and Home link are dev-only).

### Added
- `START-HERE.html`: the per-client checklist, served in dev at `localhost:3000/start-here` by `app/start-here/route.js` (404 in production), with a dev-only "Start here" link on the Home placeholder (`app/(site)/page.js`).
- `docs/decisions/`: decision records `0001`–`0015` (stack and pins, one repo per client, tokens, CORS, push/deploy, skills, scripts-first, `/promote`, starter-owned components, Figma as source of truth, screenshot naming, fill-empty seeding, contact API) and a README with the format, the supersede rule and the index. Client records start at `0100`. Ships with every client.
- `npm run report` (`scripts/report.mjs`, `scripts/lib/report.mjs`): what is actually built, from the real files. Per page and section: schema group, query projection, component (stub or real), rendered in the page, props spread; status done / stubbed / needs wiring / missing; copy state (seed file, open `_todo` notes); traps (a compound query read as `data?.title`, or `data?.page` on a standalone query). `-- <slug>`, `-- --json`. Read-only, always exits 0.
- `new-section` stubs start with a `// @stub new-section` marker line, which `report` reads. Older stubs are still recognized by their TODO text.
- Post-edit lint hook (`scripts/hooks/lint-edited.mjs`, `PostToolUse` on Edit/Write in `.claude/settings.json`): runs `eslint --fix` on the edited `.js`/`.mjs`/`.jsx` file and hands any remaining errors back to Claude as context. Warnings ignored, never blocks, silent on any failure. Runs ESLint with `process.execPath` (no shell, no npx).
- `reviewer` subagent (`.claude/agents/reviewer.md`): read-only (Read, Grep, Glob; no Bash). Reviews a change against the quoted request (Spec: over/under scope) and against `CLAUDE.md` and `docs/decisions/` (Standards checklist). Findings as `file:line — problem — fix`, most serious first, plus a merge-danger line.
- `/review`: runs build, lint, `npm run report`, `git status` and `git diff` (or a commit range), quotes Jordan's request verbatim, hands the raw output to `reviewer` and shows its findings unedited. Fixes nothing.
- `/retro`: at the end of a client session, collects Jordan's corrections (quoted) and classifies each: design taste (this client only, never the starter), client decision (a `0100+` record), house rule (said twice, or "always": a lint rule, script check, reviewer item, `CLAUDE.md` line or decision record, strongest first) or one-off. Asks when it can't tell taste from a house rule. Proposes a table, writes only what Jordan approves, only in the client, and lists house rules for `/promote`.
- `CLAUDE.md` "Working habits": plan mode for anything bigger than a small fix, one session per task, rewind doesn't restore script/Bash changes (commit first), effort in the model picker, and the `/section` → localhost → `/review` → fix → `/retro` loop.

### Changed
- `/section` deletes the stub marker once the component is real and ends by running `npm run report -- <slug>`; `/section` and `/schema` end by suggesting `/review`.
- `npm run check` shares its seed-note counter with `report` (`countSeedNotes()` in `scripts/lib/seed.mjs`).
- `.claude/settings.json` allows `npm run report` and `git status *`, and wires the lint hook.
- `CLAUDE.md`: read `docs/decisions/` before structural changes and supersede a record instead of working around it; the release-build exception to "only through `/promote`" (decision 0010); `/review` and `/retro` in Working rules. `/retro` refuses to run in the starter.
- **Node must be installed system-wide** (README Requirements, decision 0002). Claude Code runs hooks with the Node on the Windows PATH, not nvm's; with an old system Node the lint hook silently did nothing.
- `.gitignore` ignores `.claude/settings.local.json` (used for `/promote`, never committed).
- README, START-HERE.html and `docs/README.md` updated to match: Claude Code table, commands table, per-client flow.

### Fixed
- The navigation query no longer projects `logo`. 1.1.0 said it had been removed, but it was still there. `/schema` no longer has a step to remove it.
- `report` no longer flags a compound query's own collection keys (`data?.testimonials`) as a trap. It reads the query's top-level keys and only flags other `data?.<x>` reads.
- README "Sanity access" table lists the seed script's token.

## 1.3.0 (2026-11-13)

Figma is the source of truth, and the copy now goes into Sanity as real content. No change to the site, Studio or dependencies.

### Added
- `scripts/seed.mjs` (`npm run seed`): writes `docs/seed/*.json` into Sanity as **published** documents, using `SANITY_API_TOKEN` from `.env.local` (the script reads it; Claude still never reads `.env` files). Plain `fetch`, no new dependency.
  - **Safe by default:** only fills documents and fields that are empty, never overwrites an edit made in Studio. Arrays that already have anything in them are left alone. `ifRevisionID` makes a mid-run edit fail loudly instead of being overwritten.
  - **Drafts:** if a document has an unpublished Studio draft, its empty fields are filled too, and the output names every draft it touched.
  - `--dry-run` (reads Sanity, writes nothing), `--dry-run --offline` (checks the files, no network or token), `-- <slug>` for one file, `--force` to overwrite (never deletes other fields), `--init <slug>` for a skeleton.
  - Images are skipped in this version: `{ "$image": "..." }` markers are counted and listed. Keys not in the schema are reported and not written.
- `docs/seed/` content files: one JSON file per page (`home.json` → `homePage`), other singletons with `_type`, collections as a top-level array with stable `_id`s. Paragraph arrays are JSON arrays, array items get a deterministic `_key`, missing copy is omitted with a `_todo` note. Shape in `.claude/skills/schema/seed.md` and `docs/README.md`.
- `/schema` writes the seed files at the end of Phase 1 (Figma copy first, content draft as the fallback) and hands the seed step to Jordan after Phase 3.
- `npm run docs` recognizes a **content draft** by keyword (`content`, every match kept, wins over `wireframe`/`overview` when a name matches both) and shows which pages have a seed file.
- `npm run check` flags pages with no `docs/seed/<slug>.json` and open `_todo` notes in the seed files.

### Changed
- **The Figma design is the only required input.** `/schema` no longer stops when there is no overview; overview, wireframe, content draft and design brief are optional background. Where one disagrees with Figma, Figma wins and `/schema` lists every difference in its analysis instead of following the doc silently.
- Behavior Figma can't show (CMS vs hardcoded, collections, filtering, who edits what) is asked in `/schema`'s analysis against the final design, with the docs' suggestion as the default. Jordan decides.
- Copy priority: final copy visible in Figma, then the content draft where Figma shows placeholder text, otherwise empty and flagged. `/schema`'s analysis has a per-page copy-state item.
- Rules are written as "the Figma design" (screenshots today), so the Figma MCP can replace screenshots later without touching anything else.
- `.claude/settings.json` allows `npm run seed -- --dry-run` (always put `--dry-run` first). A real `npm run seed` or `--force` is not allowed and prompts.
- `docs/README.md`, `CLAUDE.md`, `README.md`, `/schema` and `/section` updated to match.

### Rules
- Per-client order: `new-client` → `/theme` → check `/design` → `/schema` → `npm run seed -- --dry-run`, `npm run seed` → `/section` → `npm run check`.
- `initialValue` stays in the schemas (it still helps for documents created later in Studio); for a seeded document the seed file is the copy that counts.

---

## 1.2.0 (2026-11-13)

Scripts-first build system: every mechanical step is a Node script in `scripts/`, and the skills call them and do only the judgment. The whole per-client flow can be run by hand without Claude. No change to the site, Studio or dependencies.

### Added
- `/theme` + `scripts/theme.mjs` (`npm run theme`): the style guide → design system. Reads `docs/style-guide/tokens.json` and regenerates the `@gen` regions of `tailwind.config.js`, `app/globals.css`, `app/layout.js` and `data/config/theme.js`. Single vs split font, fluid clamps, `--heading-color`/`--accent-color`, one class per guide style, starter aliases kept, buttons out of scope. `--init` writes a blank tokens file, `--dry-run` previews. Deterministic and idempotent.
- `scripts/docs-index.mjs` (`npm run docs`): shows the pages, sections and source docs `/schema` and `/section` will read, and flags mis-named screenshots. `--json` for the skills.
- `scripts/new-page.mjs` / `remove-page.mjs` / `new-section.mjs`: scaffold (and un-scaffold) a page's schema + query + page file + registration, and a section component wired into its page. Idempotent, `--dry-run`.
- `scripts/check.mjs` (`npm run check`): pre-launch check (env vars by name, placeholders, button kit, theme, `/design/checklist`, placeholder pages, registration sync) plus an off-machine checklist.
- `scripts/bump-version.mjs` (`npm run bump`, starter only): the version + CHANGELOG step of `/promote`.
- `scripts/lib/`: shared helpers (args, name conversions, EOL-safe file + marker edits, `docs/` parsing).
- Screenshot naming convention: one per section, `NN-<slug>-page-<section>.ext`, NN restarting per page. The slug picks the page, the section name becomes the schema group + component, NN sets the order.
- `data/config/theme.js` drives the `/design` Colors and Typography previews, so `/design` shows each client's real system (incl. per-client type classes).
- `app/(site)/design/checklist`: the project setup checklist now ships here (noindexed), linked from `/design`, instead of being relocated per client.

### Changed
- `CLAUDE.md` rewritten as a human handbook (the per-client order, the scripts, the guardrails) that still works as Claude's instructions.
- `/schema` and `/section` skills call the scaffold scripts and the new screenshot naming; `/promote` uses `npm run bump` and `.claude/settings.local.json` (the VS Code panel has no `/add-dir`).
- `new-client.mjs` strips the starter-only scripts (`new-client`, `bump`) from client projects.
- `rounded-lg`/`rounded-sm` → `rounded` in `ButtonPreviews`, `ProjectChecklist`, `MobileNavbar`, so they survive `/theme` dropping the `sm`/`lg`/`2xl` radius steps.

### Rules
- Never edit or commit in the starter except through `/promote`.
- Per-client order: `new-client` → `/theme` → check `/design` → `/schema` → `/section`.

---

## 1.1.1 (2026-11-13)

### Fixed
- `ButtonLink` default `variant` was `'primary-light'`, which is not a key in `VARIANTS`, so a button with no `variant` got no color styling. Default is now `'primary-on-light'`. `CLAUDE.md` no longer warns about the broken default. Found in latz-pilot-test.

## 1.1.0 (2026-11-13)

Adds the Claude Code layer. No change to the site, Studio or dependencies.

### Added
- `CLAUDE.md`: the rules distilled from the Schema & Query, Build Companion, Style Guide and Contact Form System generator docs. Imports `AGENTS.md` (written by `next dev`) instead of replacing it.
- `.claude/skills/schema`: `/schema` replaces the Schema & Query Generator. Analysis, then schemas, queries and page files with approval after each phase. Reads the real starter files, updates `sanity/presentation.js`, runs the build per phase. Code patterns in `patterns.md`.
- `.claude/skills/section`: `/section` replaces the Build Companion. One section at a time from a screenshot, against the page's real query and the client's actual `globals.css`, color slots, `IMAGE_PRESETS` and `ButtonLink` state.
- `.claude/skills/promote`: `/promote` ports a client fix into the starter (second working folder), strips client values, updates `CLAUDE.md`, runs the starter build, bumps the version and adds a CHANGELOG entry. Never commits or pushes.
- `.claude/settings.json`: allows build, lint and read-only git; asks before installs and commits; denies `git push`, `vercel` and reading real `.env` files (Bash and PowerShell).
- `docs/README.md`: per-client source material convention (overview, wireframe, design brief, screenshots named by slug).
- `scripts/check-icon.mjs`: checks `@sanity/icons` subpath imports exist (`node scripts/check-icon.mjs Cog Home`).

### Decisions
- Generator rule "Home renders Typography/ColorPalette/ButtonPreviews" is dropped. Those stay at `/design`. When `/schema` builds Home it moves `ProjectChecklist` to `/design/checklist` (noindexed with the rest of `/design`); remove that page at launch.
- `Section.js` is starter code, not "never modified": it changes only through `/promote`.
- `/schema` and `/section` stop if `package.json` name is `latz-starter`; only `/promote` edits the starter.
- The generators' canonical `sanity.config.js` / `structure.js` / "confirmed-safe icon" sections are gone. Commands read the real files.
- `navigation` query no longer projects `logo` (the schema has no such field); `/schema` removes it in client builds.

---

## 1.0.0 (2026-11-12)

First version of the merged starter. Replaces `July-2026-Starter-Template` (Next.js) + `latz-cms-template` (Sanity overlay + `apply-template.sh`).

### Architecture
- One repo: Sanity Studio embedded at `/latz-studio` (`basePath` to match). No more separate Studio repo or `sanity deploy`.
- `app/(site)/` route group so the site layout (nav, footer, globals.css, Tailwind preflight) never wraps the Studio. Minimal root layout. `SiteShell` shared by the site layout and the root 404.
- Schemas, `structure.js` and Studio components moved to `sanity/`. New `sanity/env.js` (shared connection settings) and `sanity/branding.js` (the one per-client Studio file: title, logo, CMS guide URL, colors).
- Presentation tool (live preview + click-to-edit) with draft mode and stega. `sanity/presentation.js` maps documents to routes.
- Builds and runs with no Sanity project ID (placeholder content, "not connected" Studio screen).
- `scripts/new-client.mjs` replaces `apply-template.sh`: copies the starter, creates the client's own Sanity organization + project, CORS, both API tokens, `.env.local`, first commit.

### Versions (all pinned exactly)
- Next 15.5 → **16.4.6** (required by next-sanity 13). `middleware.js` → `proxy.js`, `next lint` → `eslint .`, Turbopack is the default bundler.
- next-sanity 9 → **13.4.0**, sanity **6.23.0**, @sanity/vision 6.23.0, @sanity/image-url **2.1.1** (`createImageUrlBuilder`)
- React **19.3.1**, Tailwind **3.4.19** (staying on v3), Framer Motion **12.43.0**
- `engines.node` `>=22.12`
- Dropped: `@sanity/themer` (Studio theme now uses `buildLegacyTheme` from `sanity`), `@sanity/visual-editing` (bundled in next-sanity), `multiparty` (unused)

### Fixed (from the July starter)
- Contact API imported `clientConfig`; config exports `contactConfig`
- `buildPageMetadata`: added `params` pass-through and the `seo ?? page.seo` fallback for compound queries; stega-cleans page SEO
- Contact form field names now agree everywhere: `phone` + `submittedAt` (config, API route, schema, email templates)
- Query files renamed so exports match filenames: `FETCH_HOME_PAGE_QUERY.js`, `FETCH_CONTACT_PAGE_QUERY.js`. Home query filters by `_id` like the others.
- `Section`: default `py-5 lg:py-8.75`, new `id` prop
- Fonts resolve in the raw starter: one face loaded as `--font-heading`, `fontFamily.default` points at it (single-font default, matches the Style Guide generator)
- `IMAGE_PRESETS` starts empty; `SanityImage` falls back to a default size instead of crashing
- Page files use `<Section>`; contact page renders the form
- `createClient` no longer runs with an empty project ID
- Resend client created per request, so the API route no longer crashes without `RESEND_API_KEY`
- `BaseModal` mount logic rewritten for the React Compiler lint rules; `shadow-lg` (not in the config) → `shadow-lifted`
- Footer reads seoSettings without stega (it feeds `tel:`/`mailto:` links)

### Changed
- Contact form moved to `components/forms/` and brought in line with the Contact Form System doc: 2-column grid (textarea/radio full width), success/reset button, `emailLogo` on seoSettings with a live override in the API route
- Sanity tokens split: no token for published reads, viewer token for draft mode, editor token only in the contact API route
- `USE_CMS` is derived from `NEXT_PUBLIC_SANITY_PROJECT_ID` instead of a hand-flipped flag
- `/latz-studio`, `/design`, `/cms-guide.html`, `/api` noindexed (header + sitemap + robots.txt)
- MTSCW's SVG `?url` rule, ported to Turbopack
- Redevelopment Resources' `data/config/redirects.mjs` pattern, wired into `next.config.mjs`
- Vision (GROQ playground) in the Studio only in development
- Sitemap/robots output gitignored; placeholder `siteUrl` no longer defaults to latzwebdesign.com

### Removed
- `data/set-up/` (`SanitySetup.js`, `SEOSetup.js`, env and schema templates): the starter is the setup now. Env template → `.env.example`.
- `lib/seo/mainLayoutMetadata.js`, `lib/seo/pageMetadata.js` (unused)
- `createElement` workaround in `sanity.config.js` (Next compiles JSX in `.js`)
