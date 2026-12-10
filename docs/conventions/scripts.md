# The scripts

Moved from `CLAUDE.md` in 1.8.0 (B0). Read it when you need a script's flags or what it does.

| Command | What it does | Driven by |
|---|---|---|
| `npm run theme` | Style guide → `tailwind.config.js`, `globals.css`, `layout.js`, `/design`, the contact emails' colors. Reads `docs/style-guide/tokens.json`. `-- --init` writes a blank one. | `/theme` |
| `npm run icons` | Square brand mark (`public/images/logos/brand-mark.png` or `.svg`, `-- --src` overrides) → `app/favicon.ico`, `app/icon.png` (512), `app/apple-icon.png` (180, the tile), and the Studio logo `public/cms/client-logo.png` (the tile, rounded; points `branding.logoUrl` at it while it is the placeholder). Tile: a transparent mark on the first theme color with 3:1 against it, a solid mark as is. Idempotent; sharp from Next. | by hand (A5.6) |
| `npm run docs` | Shows what `/schema` and `/section` will read in `docs/`: the Figma design (pages, sections), the optional background docs found (overview, wireframe, content draft, brief), the build plan (`docs/build-plan.md`: filled, still the template, `<...>` placeholders left, or missing), and any mis-named screenshot. `-- --json` for the skills. | `/schema`, `/section` |
| `npm run new-page -- <slug>` | Stub schema + query + page file, registered in `index.js`, `structure.js`, `presentation.js`. | `/schema` |
| `npm run remove-page -- <slug>` | Reverses new-page (files, the page's section components, registration). Leaves navigation content alone. | `/schema` |
| `npm run new-section -- <page> <section>` | Component stub with the Section wrapper, imported and placed in the page. | `/section` |
| `npm run seed -- --dry-run` | Shows what the copy in `docs/seed/*.json` would write into Sanity, and which Studio drafts it would touch. Reads Sanity, writes nothing. `-- --dry-run --offline` checks the files only (no network, no token). | `/schema` (offline only) |
| `npm run seed` | Writes `docs/seed/*.json` into Sanity as **published** documents. Fill-empty only: never overwrites a Studio edit. `-- <slug>` seeds one file, `-- --force` overwrites (Jordan's call), `-- --init <slug>` writes a skeleton. Reads `.env.local` itself. | by hand (Jordan) |
| `npm run report` | What is actually built, from the real files: per page, each section's schema group, query projection, component (stub or real), page wiring, copy state, and traps (a compound query read as `data?.title`). `-- <slug>` for one page, `-- --json`. Read-only. | `/section`, `/review` |
| `npm run validate` | Shape check: every JSON file a `docs/schemas/index.json` glob matches, against its schema (decision 0030, `output-formats.md`). `-- <file>` one file (`--schema <type>` if unregistered), `-- --examples` the schema self-test (valid examples pass, broken fail). Errors name file + field path. Read-only; `check` runs the same validation. | by hand, render scripts |
| `npm run check` | Pre-launch check during the build (see `check.md`). | by hand |
| `npm run check -- --launch` | The same check for launch day (runbook B4): every launch item blocks (build plan filled in, journey store, honeypot, www site URL, `CLIENT_EMAIL` not the Resend login, `email.fromDomain` verified in Resend, leads counted and not publicly readable, real business name matches SEO Settings, privacy date, SEO Settings email not `@latzwebdesign.com`, SEO cache at 300, page cache 60, favicon set, SEO Settings OG image). Reads only, never prints values. | by hand |
| `npm run email-domain` | Final review: adds `mail.<domain>` to the client's Resend account and prints the DNS records. `-- --verify` checks them and, once verified, writes `email.fromDomain` in `data/config/contact.js`. Needs a full-access `RESEND_API_KEY`. | by hand (Jordan): writes to Resend and contact.js |
| `npm run insights-db -- --dry-run` | Prints the SQL for the Client Insights journey tables. Connects to nothing. | by hand |
| `npm run insights-db` | Creates the journey tables in the client's Neon Postgres (`CREATE ... IF NOT EXISTS`, safe to rerun). Reads `DATABASE_URL` from `.env.local` itself. | by hand (Jordan) |
| `node scripts/check-icon.mjs <names>` | Confirms `@sanity/icons` names exist before you import them. | `/schema` |
| `npm run render-<type>` | **Convention, none yet.** `scripts/render-<type>.mjs`: one JSON file → its markdown and HTML views, each with the "GENERATED, edit the JSON" header (`scripts/lib/render.mjs`). Validates first. See `output-formats.md`. | the skill that writes the JSON |
| `npm run bump -- <patch\|minor\|major> "<line>"` | **Starter only.** Version bump + CHANGELOG entry. | `/promote` |
| `npm run new-client -- --name "..."` | **Starter only.** Create a client project. | by hand |
