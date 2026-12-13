# Pre-launch and `npm run check`

Moved from `CLAUDE.md` in 1.8.0 (B0). Read it before changing `scripts/check.mjs` or the dev-page host gates, and at launch.

The order is the runbook's: build (A5), sending domain (A6), transfer (B1), Neon
(B2), domain/site URL/`CLIENT_EMAIL`/CORS (B3), and only then **`npm run check --
--launch` (B4)**. Plain `npm run check` is for during the build.

`npm run check` flags what's easy to forget: `docs/build-plan.md` still the
template or with `<...>` placeholders left (warns), unset env vars (by name, never
value; `SANITY_API_TOKEN` included), `NEXT_PUBLIC_SITE_URL` unset or not https
(and the layout or JSON-LD still reading an old SEO Settings `siteUrl`), no real
business name (`CLIENT_NAME` left in `branding.js` or `contact.js`), placeholder CMS guide / Studio logo, buttons not styled for
this client (`buttonStyles.js` still the starter template), theme not run, the form's spam honeypot missing, not `inert`,
clashing with a real field, named or labeled with an autofill word, or still the
`f_starter` placeholder, the `/design/checklist` page still present, the
accessibility statement still the one-word stub (blocks), pages
still on the title placeholder, page registration out of sync, pages with no
`docs/seed/<slug>.json`, and open `_todo` notes in the seed files (only `_todo`
warns; `_note`s are listed as information; whether Sanity
actually has the copy: `npm run seed -- --dry-run` says "nothing to do" once it does),
every JSON file a `docs/schemas/index.json` glob matches against its schema (blocks per bad
file, id `json-shape:<file>`; no line at all when no such file exists, decision 0030;
the starter's `docs/figma.json` template passes, so its expected result is unchanged),
and Client Insights: `InsightsCapture` missing from `SiteShell` (blocks), the
contact route not saving attribution, the old `CTA Click -` events back, the
cleanup cron missing from `vercel.json`, `DATABASE_URL`/`CRON_SECRET` unset, and
it connects to the journey store and reports the table names and the session
count (warns on a wrong URL or a skipped `insights-db`; never prints the URL), an
empty `email.fromDomain` (warns), the privacy date still the starter's (warns),
the favicon set not made (`npm run icons`), an `icons` key in a layout or an
`app/opengraph-image.*` file, the starter's default OG image (warns), and the
Tailwind class check below (two warnings).
**`-- --launch`** turns every launch item into a blocker and adds: the site URL is
`https://www.<domain>` (not the preview subdomain or vercel.app), `CLIENT_EMAIL`
is not `@latzwebdesign.com`, `email.fromDomain` is verified in Resend, leads
counted with the token ("N leads, 0 public"; none at all blocks: send one test
submission) and none has a root ID, the business name in `branding.js` and
`contact.js` matches SEO Settings → Site Name, SEO Settings has an email that is not
`@latzwebdesign.com`, `fetchSeoSettings` revalidate is 300, no
page `revalidate` or `fetchContent` below 60, and SEO Settings has a Default OG
Image while the default file is the starter's, and the dev pages are hidden on
the live domain (the `/design` and ✦ host gates in code, the site URL's host
not a design host), and the **Sanity CORS origins are exactly three**
(`http://localhost:3000`, the apex and `www`, spec 16 B14): see "CORS" below. It
can't see off-machine things (CORS credentials, Vercel env vars and domains,
Deployment Protection, the rest of SEO Settings, inviting the client, a real contact-form
send, the live data check) and lists those for you to do by hand. Neon, the
transfer and the domain come before it, not after. Remove the
`app/(site)/design/checklist` folder at launch (the page and
`ProjectChecklist.js` together; `/design` links to it only while it exists,
via `next.config.mjs`).

**Tailwind classes** (spec 16 B12, `scripts/lib/classes.mjs`; `npm run report`
lists every one by file:line, `check` warns with the first three). It reads every
`className` in the files `tailwind.config.js` `content` names (comments skipped).
- **Undefined class** (warning, id `undefined-classes`): Tailwind produces no CSS
  for it with this project's config, so it silently does nothing (`text-lg`,
  `bg-gray-500`, a typo). The installed `tailwindcss` decides: `app/globals.css` is
  run through it with the classes as content, so config keys, `theme.js` classes,
  plugins and `globals.css` `@layer` rules all count. No hand-kept list. Only
  `group` and `peer` (Tailwind's marker classes, no CSS of their own) are let through.
- **Arbitrary value** (warning, id `arbitrary-values`): a bracket value
  (`min-h-[70svh]`, `bg-light/[44%]`). Fix: a theme key in the hand-written part
  of `tailwind.config.js` (never inside the `@gen` regions), or an existing key
  with the exact same value.
- **One fixed exemption:** `components/design/` (the `/design` preview shows raw
  sizes on purpose), set as `ARBITRARY_EXEMPT` in `scripts/lib/classes.mjs`. It
  covers the arbitrary-value listing only; the undefined-class check runs there too.
- **Marker for a deliberate one-off:** `arbitrary-ok: <reason>` in a comment on the
  same line, or alone on the line directly above (a `//` comment between JSX
  attributes works). It covers that one line only. The reason is required: a marker
  without one is warned and the value still counts. `report` prints a count of
  marked lines so they stay visible. The starter has one: the contact form
  honeypot (`arbitrary-ok: honeypot off-screen`).
- **Can't check** (a note, never a warning): a class built at runtime
  (`` `py-${n}` ``, against the house rule) or a `className` that is a variable with
  no string in it (`siteTone.border`). `className={className}` pass-through is skipped.
  `report` counts these and lists the runtime-built ones.

- **Class strings in named constants** (B12 leftover): a class string outside a
  `className` is checked with the same three rules (undefined = finding, arbitrary =
  listed, runtime-built = a note). The list is the `CLASS_CONSTANTS` constant in
  `scripts/lib/classes.mjs`, fixed on purpose: `BOX`, `BUTTON_BASE` and `VARIANTS` in
  `components/ui/buttonStyles.js`; `siteTone` in `data/config/theme.js`;
  `PANEL_THEMES` in `components/layout/navigation/MobileNavbar.js` (the "PANEL_THEME"
  set: the constant lives there, not in `theme.js`); `H2` and `P` in the two legal pages.
  Only string **values** are read (object keys such as `'primary-on-light'` are not
  classes); `${BOX}` inside a template is fine when `BOX` is also listed. A
  `className={P}` of a listed constant gets no "can't check" note: `P` is checked where it
  is written. Add a name to the list when a new constant starts holding classes.

The starter shows zero undefined and zero arbitrary (79 class strings in the constants
too), so the expected result is unchanged.

**CORS** (`check -- --launch` only, spec 16 B14, `scripts/lib/cors.mjs`): `npx sanity cors
list --project <id>` (Jordan's Sanity login: the project's API tokens can't read CORS)
gives the origins; `compareCors` compares them with exactly `http://localhost:3000`,
`https://<domain>` and `https://www.<domain>` (the domain from `NEXT_PUBLIC_SITE_URL`).
Missing and extra origins are named in the message (id `cors-origins`). The comparison is
a pure function, tested on a fixture list. If the CLI can't list (not logged in), it
blocks with that reason rather than passing. Whether each origin allows credentials is not
read: it stays on the by-hand list. Not part of the starter's plain `check`.

**DNS** (`email-domain -- --verify`, B13, `scripts/lib/dns.mjs`): not part of `check`;
see runbook A6 step 4.

**In the starter itself** `npm run check` always fails a known set (no
`.env.local`, `CLIENT_NAME`, the template buttons...). Those ids are listed in
`scripts/lib/check-expected.json` (spec 16 F21), and check prints "matches the
expected starter result" or names each new or gone item. A starter change that
moves the result updates that file in the same commit.

**Dev pages by host, not `NODE_ENV`** (spec 16 S4): the preview host is a
production build too. `/design` and the floating ✦ badge show on localhost and
`<slug>.latzwebdesign.com` (the client's review), 404 / hidden on the live
domain and `*.vercel.app`: one rule, `isDesignHost` in
`data/config/designHosts.mjs`, used by `app/(site)/design/layout.js` (reads
the host, so `/design` renders per request), `DesignSystemBadge` (decides in
the browser, so `SiteShell` never reads the host and pages stay static) and
`check`. `/handbook` and `/start-here` stay dev-only (`NODE_ENV`).
