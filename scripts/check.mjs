#!/usr/bin/env node
// scripts/check.mjs  (npm run check)
// Pre-launch check: catches the things easy to forget before a client goes
// live. Read-only. Blockers exit 1; warnings don't. It reads .env.local only to
// see WHICH keys are set and NEVER prints a value — just names and presence.
//
//   npm run check
//
// It can't verify anything off the machine (Sanity CORS, Vercel env vars,
// inviting the client, the contact form actually sending) — those are listed at
// the end as a manual checklist.

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { c } from './lib/args.mjs';
import { countSeedNotes } from './lib/seed.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (rel) => path.join(ROOT, rel);
const read = (rel) => (existsSync(P(rel)) ? readFileSync(P(rel), 'utf8') : null);

const results = []; // { level: 'blocker'|'warn', ok, msg }
const blocker = (ok, msg) => results.push({ level: 'blocker', ok, msg });
const warn = (ok, msg) => results.push({ level: 'warn', ok, msg });

// Checks run after all helpers are defined (see run() at the bottom).
async function run() {
// ── Env vars (names + presence only, never values) ──────────────────────────
const env = parseEnv(read('.env.local'));
const REQUIRED = ['NEXT_PUBLIC_SANITY_PROJECT_ID', 'RESEND_API_KEY', 'CLIENT_EMAIL', 'FORM_TOKEN_SECRET'];
const RECOMMENDED = ['SANITY_VIEWER_TOKEN', 'SANITY_API_TOKEN', 'NEXT_PUBLIC_SANITY_DATASET'];
if (env === null) {
	blocker(false, '.env.local not found (run new-client, or copy .env.example)');
} else {
	for (const k of REQUIRED) blocker(!!env[k], `${k} is set`);
	for (const k of RECOMMENDED) warn(!!env[k], `${k} is set`);
	checkSiteUrl(env.NEXT_PUBLIC_SITE_URL);
}

// ── Placeholders left in code ───────────────────────────────────────────────
const branding = read('sanity/branding.js') || '';
const contact = read('data/config/contact.js') || '';
// Only the quoted placeholder value counts, so a comment mentioning it doesn't block.
blocker(!/'CLIENT_NAME'/.test(branding + contact), 'CLIENT_NAME replaced in branding.js and contact.js');

const cmsGuide = read('public/cms-guide.html') || '';
blocker(!/PLACEHOLDER/.test(cmsGuide), 'public/cms-guide.html replaced (placeholder gone)');

const logo = read('public/cms/client-logo.svg') || '';
warn(!(/\/cms\/client-logo\.svg/.test(branding) && />LW</.test(logo)), 'Studio logo set (branding.logoUrl / client-logo.svg not the placeholder)');

const contactPhone = contact.match(/phone:\s*'([^']*)'/);
warn(!(contactPhone && contactPhone[1] === ''), "contact.js branding phone filled in (or intentionally blank)");

// ── Contact form spam guard (decision 0017) ─────────────────────────────────
checkSpamGuard(contact);

// ── Client Insights (decision 0018) ─────────────────────────────────────────
checkInsights(env);
await checkJourneyStore(env);

// ── Buttons ─────────────────────────────────────────────────────────────────
const buttonLink = read('components/ui/ButtonLink.js') || '';
blocker(!/STARTER TEMPLATE BUTTON/.test(buttonLink), 'ButtonLink styled for this client (run /theme)');

// ── Theme ───────────────────────────────────────────────────────────────────
const tw = read('tailwind.config.js') || '';
warn(!/#025088/.test(tw), 'Theme applied (starter default palette replaced — run /theme)');

// ── /design/checklist still present ─────────────────────────────────────────
blocker(!existsSync(P('app/(site)/design/checklist/page.js')), 'Remove app/(site)/design/checklist at launch');

// ── Pages still on the title-only placeholder ───────────────────────────────
const placeholderPages = pageFiles().filter((f) => {
	const txt = read(f) || '';
	return /data\?\.(page\?\.)?title \?\?/.test(txt) && !/@\/components\/sections\//.test(txt);
});
warn(placeholderPages.length === 0, placeholderPages.length ? `pages still on the placeholder: ${placeholderPages.map((f) => (f === 'app/(site)/page.js' ? 'home' : f.replace('app/(site)/', '').replace('/page.js', ''))).join(', ')}` : 'every page renders real sections');

// ── Page registration in sync ───────────────────────────────────────────────
checkRegistration();

// ── Seed files (copy that npm run seed puts into Sanity) ────────────────────
checkSeedFiles();

// ── Report ──────────────────────────────────────────────────────────────────
print();
}

// ════════════════════════════════════════════════════════════════════════════

function parseEnv(text) {
	if (text == null) return null;
	const out = {};
	for (const line of text.split('\n')) {
		const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
		if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '').trim(); // value length only matters as truthy; never printed
	}
	return out;
}

// Production URL: required (sitemap, canonical URLs and metadata use it) and
// must be the real https address, not a placeholder.
function checkSiteUrl(url) {
	if (!url) {
		blocker(false, 'NEXT_PUBLIC_SITE_URL is set (sitemap and metadata fall back to example.com without it; new-client sets it from --domain)');
		return;
	}
	blocker(true, 'NEXT_PUBLIC_SITE_URL is set');
	warn(/^https:\/\//.test(url) && !/example\.com|localhost/.test(url),
		'NEXT_PUBLIC_SITE_URL is the live https address (not http, localhost or example.com)');
}

// Words browser autofill recognizes. A honeypot named or labeled like a real
// field gets filled by Chrome from a saved address and drops real leads.
const AUTOFILL_WORDS = /company|name|email|mail|phone|tel|address|website|url|org|fax|zip/i;

// contact.js is read as text (like the checks above): importing it from Node
// would warn about the typeless package.json.
function checkSpamGuard(contact) {
	const honeypot = contact.match(/honeypotField:\s*'([^']+)'/)?.[1];
	if (!honeypot) {
		blocker(false, 'contactConfig.spam.honeypotField is set in data/config/contact.js');
	} else {
		const fieldsBlock = contact.match(/formFields:\s*\[([\s\S]*?)\n\t\],/)?.[1] || '';
		const names = [...fieldsBlock.replace(/^\s*\/\/.*$/gm, '').matchAll(/\bname:\s*'([^']+)'/g)].map((m) => m[1]);
		blocker(!names.includes(honeypot), names.includes(honeypot)
			? `honeypot field '${honeypot}' is also a real form field: rename contactConfig.spam.honeypotField`
			: `honeypot field '${honeypot}' doesn't collide with a form field`);
		blocker(!AUTOFILL_WORDS.test(honeypot), AUTOFILL_WORDS.test(honeypot)
			? `honeypot field '${honeypot}' contains a word browser autofill fills (real leads get dropped): use f_ + 6 random characters`
			: 'honeypot field name is autofill-safe');
		warn(honeypot !== 'f_starter', honeypot === 'f_starter'
			? "honeypot field is still the starter placeholder 'f_starter' (new-client sets a random one; set f_ + 6 random characters by hand)"
			: 'honeypot field name is unique to this client');
	}
	// Comments stripped first: the honeypot's own comment names the attribute.
	const form = (read('components/forms/ContactForm.js') || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
	blocker(/name=\{honeypotField\}/.test(form) && /tabIndex=\{-1\}/.test(form) && /\binert\b/.test(form),
		'ContactForm.js still renders the spam honeypot, inert (restyles must keep it)');
	const label = form.match(/<label htmlFor=\{honeypotField\}>([^<]*)</)?.[1]?.trim() || '';
	blocker(label === 'Leave this field empty', label === 'Leave this field empty'
		? 'honeypot label is autofill-safe'
		: `honeypot label is '${label}': it must be 'Leave this field empty' (a field-like label gets autofilled)`);
}

// Connects to the journey store and reports table names and the session
// count. Names and counts only: never the URL, never an error message (it can
// contain the host). A warning, never a blocker.
async function checkJourneyStore(env) {
	const url = process.env.DATABASE_URL || env?.DATABASE_URL;
	if (!url) return; // checkInsights already warned
	let sql;
	try {
		const { neon } = await import('@neondatabase/serverless');
		sql = neon(url);
	} catch (error) {
		warn(false, `journey store: couldn't load the database driver (${error?.code || error?.name || 'error'})`);
		return;
	}
	const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'TIMEOUT' })), ms).unref());
	try {
		const rows = await Promise.race([
			sql.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('sessions', 'events') ORDER BY table_name"),
			timeout(15000),
		]);
		const tables = rows.map((r) => r.table_name);
		const missing = ['events', 'sessions'].filter((t) => !tables.includes(t));
		if (missing.length) {
			warn(false, `journey store reachable, but table(s) missing: ${missing.join(', ')} (run npm run insights-db)`);
			return;
		}
		const [{ n }] = await Promise.race([sql.query('SELECT count(*)::int AS n FROM sessions'), timeout(15000)]);
		warn(true, `journey store reachable: tables ${tables.join(', ')} · ${n} session${n === 1 ? '' : 's'} recorded`);
	} catch (error) {
		warn(false, `journey store: couldn't connect (${error?.code || error?.name || 'error'}). Check DATABASE_URL in .env.local is Neon's current one`);
	}
}

// Tracking, attribution and the journey store. Files read as text, like above.
function checkInsights(env) {
	const strip = (txt) => (txt || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
	const shell = strip(read('components/layout/SiteShell.js'));
	blocker(/<InsightsCapture\b/.test(shell), 'InsightsCapture is in SiteShell (lead source, journeys and events are recorded)');
	const route = strip(read('pages/api/submitContactForm.js'));
	warn(/cleanAttribution\(/.test(route) && /\.\.\.attribution/.test(route), 'contact route saves attribution on the lead (cleanAttribution)');
	const oldCta = ['components/ui/ButtonLink.js', 'components/layout/navigation/DesktopNavbar.js', 'components/layout/navigation/MobileNavbar.js']
		.filter((f) => /CTA Click - /.test(strip(read(f))));
	warn(oldCta.length === 0, oldCta.length ? `old 'CTA Click - …' tracking is back in ${oldCta.join(', ')} (use trackCtaClick: 2-property limit)` : 'CTA clicks use cta_click');
	let crons = [];
	try { crons = JSON.parse(read('vercel.json') || '{}').crons || []; } catch { /* reported below */ }
	warn(crons.some((cron) => cron.path === '/api/insights/cleanup'), 'vercel.json runs the monthly journey cleanup (/api/insights/cleanup)');
	if (env) {
		warn(!!env.DATABASE_URL, env.DATABASE_URL ? 'DATABASE_URL is set (journey store)' : "DATABASE_URL not set: journeys are not stored. Expected during development; at launch, after moving the project to the client's Pro team, add Neon there, copy Neon's DATABASE_URL into .env.local by hand, then npm run insights-db");
		warn(!!env.CRON_SECRET, env.CRON_SECRET ? 'CRON_SECRET is set (journey cleanup)' : 'CRON_SECRET not set: the 13-month journey cleanup refuses to run');
	}
}

function pageFiles() {
	const base = 'app/(site)';
	const out = [];
	const home = `${base}/page.js`;
	if (existsSync(P(home))) out.push(home);
	for (const entry of safeReaddir(base)) {
		const f = `${base}/${entry}/page.js`;
		if (existsSync(P(f)) && !['design', 'legal'].includes(entry)) out.push(f);
	}
	return out;
}
const safeReaddir = (rel) => (existsSync(P(rel)) ? readdirSync(P(rel), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : []);

function checkRegistration() {
	const index = read('sanity/schemaTypes/index.js') || '';
	const structure = read('sanity/structure.js') || '';
	const presentation = read('sanity/presentation.js') || '';
	const types = [...index.matchAll(/^import (\w+Page) from/gm)].map((m) => m[1]);
	for (const t of types) {
		const inStructure = new RegExp(`'${t}'`).test(structure);
		const inPresentation = new RegExp(`type: '${t}'`).test(presentation);
		const hasQuery = queryFilesMention(t);
		warn(inStructure && inPresentation && hasQuery, `${t} registered everywhere (structure${inStructure ? '' : ' ✗'}, presentation${inPresentation ? '' : ' ✗'}, query${hasQuery ? '' : ' ✗'})`);
	}
}
// Offline only: every page type should have docs/seed/<slug>.json, and the
// seed files should have no open notes. Whether Sanity actually has the copy is
// a live question: `npm run seed -- --dry-run` answers it ("nothing to do" = seeded).
function checkSeedFiles() {
	const index = read('sanity/schemaTypes/index.js') || '';
	const slugs = [...index.matchAll(/^import (\w+)Page from/gm)].map((m) => m[1].replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^-/, ''));
	const have = new Set(safeFiles('docs/seed').filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')));
	for (const slug of slugs) warn(have.has(slug), have.has(slug) ? `docs/seed/${slug}.json exists` : `no docs/seed/${slug}.json (that page's copy is not seeded: npm run seed -- --init ${slug})`);
	let open = 0;
	for (const f of have) {
		try { open += countSeedNotes(JSON.parse(read(`docs/seed/${f}.json`))); } catch { warn(false, `docs/seed/${f}.json is not valid JSON`); }
	}
	if (have.size) warn(open === 0, open ? `${open} open _todo/_note in docs/seed/ (npm run seed -- --dry-run --offline lists them)` : 'no open _todo/_note in docs/seed/');
	if (have.size) hint = 'Is the copy in Sanity yet? npm run seed -- --dry-run says "nothing to do" once it is.';
}
const safeFiles = (rel) => (existsSync(P(rel)) ? readdirSync(P(rel), { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name) : []);
let hint = '';

const safeReaddirFiles = (rel) => (existsSync(P(rel)) ? readdirSync(P(rel)).filter((f) => f.endsWith('.js')) : []);
function queryFilesMention(type) {
	for (const f of safeReaddirFiles('data/queries/pages')) {
		if (new RegExp(`"${type}"`).test(read(`data/queries/pages/${f}`) || '')) return true;
	}
	return false;
}

function print() {
	const blockers = results.filter((r) => r.level === 'blocker');
	const warns = results.filter((r) => r.level === 'warn');
	const failedBlockers = blockers.filter((r) => !r.ok);
	const failedWarns = warns.filter((r) => !r.ok);

	console.log(c.bold('\nPre-launch check\n'));
	for (const r of results) {
		const mark = r.ok ? c.green('✓') : r.level === 'blocker' ? c.red('✗') : c.yellow('!');
		console.log(`  ${mark} ${r.msg}`);
	}

	if (hint) console.log(`\n  ${c.dim(hint)}`);

	console.log(c.bold('\nStill to do off the machine (check by hand):'));
	for (const m of [
		'Add the live domain to Sanity CORS (Allow credentials)',
		'Copy every .env.local value into Vercel (all three environments), FORM_TOKEN_SECRET and CRON_SECRET included; never an empty DATABASE_URL (Neon creates it)',
		'Journey store: project moved to the client\'s Pro team first (integrations don\'t move with a transfer), then Neon added there (D.C. region, all three environments, no prefix), npm run insights-db, then redeploy',
		'Vercel → Deployment Protection = Only Preview Deployments (production public); Web Analytics enabled',
		'Studio → SEO Settings: phone, email and site name filled in and published',
		'Invite the client in sanity.io/manage → Members',
		'Send a real contact form submission and confirm the email + Studio submission',
		'Client Insights: live check with the two Neon queries (docs/specs/09-client-setup-runbook.md B5) and Vercel → Analytics → Events',
	]) console.log(`  ${c.dim('·')} ${m}`);

	console.log('');
	if (failedBlockers.length) {
		console.log(c.red(`${failedBlockers.length} blocker(s) to fix before launch.`) + (failedWarns.length ? c.yellow(` ${failedWarns.length} warning(s).`) : ''));
		process.exit(1);
	}
	console.log(c.green('No blockers.') + (failedWarns.length ? c.yellow(` ${failedWarns.length} warning(s) to review.`) : ' Ready when the off-machine items are done.'));
}

await run();
