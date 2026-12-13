#!/usr/bin/env node
// scripts/check.mjs  (npm run check, npm run check -- --launch)
// Pre-launch check: catches the things easy to forget before a client goes
// live. Read-only: it never writes a file or to a service. Blockers exit 1;
// warnings don't. It reads .env.local and NEVER prints a value or a URL, only
// names, presence and counts. It uses some values to connect:
//   - DATABASE_URL: the journey store (table names + session count)
//   - --launch only: the Sanity project ID (unauthenticated queries: leads
//     must not be public; SEO Settings has an OG image while the default file is
//     the starter's, and a Site Name matching the business name in code) and
//     SANITY_API_TOKEN (counts all leads, so "0 public" is never vacuous; no
//     lead with a public root ID), and RESEND_API_KEY (the sending domain is
//     verified in Resend)
//
// In the starter itself the result is compared with scripts/lib/check-expected.json.
// JSON files registered in docs/schemas/index.json are shape-checked (B22).
//
//   npm run check               during the build: launch items are warnings
//   npm run check -- --launch   runbook B4: every launch item is a blocker
//
// --launch also lists the Sanity CORS origins (sanity cors list, Jordan's login)
// and compares them with exactly localhost:3000, apex and www (B14).
// It can't verify anything off the machine (CORS credentials, Vercel env vars,
// inviting the client, the contact form actually sending) — those are listed at
// the end as a manual checklist.

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { c } from './lib/args.mjs';
import { readSeedNotes } from './lib/seed.mjs';
import { readBuildPlan } from './lib/docs.mjs';
import { registeredFiles, validateFile, compileAll } from './lib/validate.mjs';
import { checkClasses } from './lib/classes.mjs';
import { compareCors, describeCors, expectedOrigins, parseCorsList } from './lib/cors.mjs';
import { spawnSync } from 'node:child_process';
import { isDesignHost } from '../data/config/designHosts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (rel) => path.join(ROOT, rel);
const read = (rel) => (existsSync(P(rel)) ? readFileSync(P(rel), 'utf8') : null);

const LAUNCH = process.argv.slice(2).includes('--launch');

// { level: 'blocker'|'warn', ok, msg, id }. The id names the check for the
// expected starter result (spec 16 F21, scripts/lib/check-expected.json): a
// stable one where the check can fail in the starter, else one made from the
// message's first words.
const results = [];
const idFrom = (msg) => msg.split(/[:(]/)[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 6).join('-');
const blocker = (ok, msg, id) => results.push({ level: 'blocker', ok, msg, id: id || idFrom(msg) });
const warn = (ok, msg, id) => results.push({ level: 'warn', ok, msg, id: id || idFrom(msg) });
// A launch item: a warning while building, a blocker under --launch.
const launch = (ok, msg, id) => (LAUNCH ? blocker : warn)(ok, msg, id);
const IS_STARTER = (() => {
	try {
		return JSON.parse(read('package.json') || '{}').name === 'latz-starter';
	} catch {
		return false;
	}
})();

// The privacy policy's effective date as the starter ships it. A client
// still on it hasn't reviewed the policy.
const STARTER_PRIVACY_DATE = 'December 3, 2026';
// Never a client's sending domain or live URL host.
const NOT_CLIENT_HOST = /(^|\.)(latzwebdesign\.com|resend\.dev|vercel\.app)$/i;
const SANITY_API_VERSION = 'v2025-02-19';
// The starter's own favicon.ico and default OG image (Latz artwork), by hash.
const STARTER_FAVICON_SHA256 = 'b52c46879f4968606ac06c3071b7c7299df84488258fe76c1fd7b4c4be09ebda';
const STARTER_OG_SHA256 = 'e06ef0670f0dc015ba5e8c8277f8bc0a1703295421c67f1e9c7edcb993d10a6a';
// Pages and fetchContent cache for 10 s while building; at least this at launch.
const PAGE_CACHE_MIN = 60;
// This client's dev preview host (decision 0021): package.json name is the
// client slug new-client wrote.
let PREVIEW_HOST = '<client-slug>.latzwebdesign.com';
try {
	const slug = JSON.parse(read('package.json') || '{}').name;
	if (slug) PREVIEW_HOST = `${slug}.latzwebdesign.com`;
} catch {
	// keep the placeholder
}

// Rejects after `ms`, so a slow service never hangs the check.
const timeout = (ms) =>
	new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'TIMEOUT' })), ms).unref());

// Checks run after all helpers are defined (see run() at the bottom).
async function run() {
// ── Env vars (names + presence only, never values) ──────────────────────────
const env = parseEnv(read('.env.local'));
// SANITY_API_TOKEN is required: without it leads aren't stored (no Status,
// no Source tab) and the visit is never marked converted.
const REQUIRED = ['NEXT_PUBLIC_SANITY_PROJECT_ID', 'SANITY_API_TOKEN', 'RESEND_API_KEY', 'CLIENT_EMAIL', 'FORM_TOKEN_SECRET'];
const RECOMMENDED = ['SANITY_VIEWER_TOKEN', 'NEXT_PUBLIC_SANITY_DATASET'];
if (env === null) {
	blocker(false, '.env.local not found (run new-client, or copy .env.example)', 'env-local');
} else {
	for (const k of REQUIRED) blocker(!!env[k], `${k} is set`);
	for (const k of RECOMMENDED) warn(!!env[k], `${k} is set`);
	checkSiteUrl(env.NEXT_PUBLIC_SITE_URL);
}

// ── Placeholders left in code ───────────────────────────────────────────────
const branding = read('sanity/branding.js') || '';
const contact = read('data/config/contact.js') || '';
// Real business name set (spec 16 F20). new-client writes it into branding.js
// studioTitle and contact.js branding.name / autoResponseClosing; only the
// quoted 'CLIENT_NAME' placeholder counts, so a comment mentioning it doesn't
// block. --launch also compares it with SEO Settings → Site Name.
const studioTitle = branding.match(/studioTitle:\s*'([^']*)'/)?.[1] ?? '';
const contactName = contact.match(/branding:\s*\{[\s\S]*?\bname:\s*'([^']*)'/)?.[1] ?? '';
const namePlaceholder = /'CLIENT_NAME'/.test(branding + contact) || !studioTitle.trim() || !contactName.trim();
blocker(!namePlaceholder, namePlaceholder
	? 'real business name not set: CLIENT_NAME (or blank) left in sanity/branding.js studioTitle or data/config/contact.js branding.name / autoResponseClosing (new-client sets them from --name)'
	: 'real business name set (Studio title and contact emails)', 'business-name');

const cmsGuide = read('public/cms-guide.html') || '';
blocker(!/PLACEHOLDER/.test(cmsGuide), 'public/cms-guide.html replaced (placeholder gone)', 'cms-guide');

// The Studio logo comes from the brand mark (npm run icons writes
// public/cms/client-logo.png and points branding.logoUrl at it; spec 16 F13).
const logo = read('public/cms/client-logo.svg') || '';
const logoPlaceholder = /\/cms\/client-logo\.svg/.test(branding) && />LW</.test(logo);
const logoPngMissing = /\/cms\/client-logo\.png/.test(branding) && !existsSync(P('public/cms/client-logo.png'));
warn(!logoPlaceholder && !logoPngMissing, 'Studio logo set from the brand mark (npm run icons; branding.logoUrl not the placeholder)', 'studio-logo');

const contactPhone = contact.match(/phone:\s*'([^']*)'/);
warn(!(contactPhone && contactPhone[1] === ''), "contact.js branding phone filled in (or intentionally blank)", 'contact-phone');

// ── Build plan (runbook A0, spec 16 F17) ────────────────────────────────────
const plan = readBuildPlan(P('docs'));
launch(plan.status === 'filled', {
	filled: 'docs/build-plan.md filled in (runbook A0)',
	template: 'docs/build-plan.md is still the starter template: fill it in from the A0 plan, delete the marker line',
	placeholders: `docs/build-plan.md has unfilled placeholders: ${plan.placeholders.slice(0, 3).join(', ')}${plan.placeholders.length > 3 ? ` +${plan.placeholders.length - 3} more` : ''} (npm run docs lists them)`,
	missing: 'docs/build-plan.md is missing: write the A0 plan (the starter ships the template)',
}[plan.status], 'build-plan');

// ── Contact form spam guard (decision 0017) ─────────────────────────────────
checkSpamGuard(contact);

// ── Contact form email and leads ────────────────────────────────────────────
await checkEmail(env, contact);
if (LAUNCH) await checkLeads(env);
if (LAUNCH) await checkSiteName(env, studioTitle, contactName);

// ── Site metadata (spec 16 F1) ──────────────────────────────────────────────
// metadataBase, og:url, canonical and JSON-LD come from NEXT_PUBLIC_SITE_URL
// (utils/seo/siteUrl.js); a project from before 1.7.2 read SEO Settings
// siteUrl, and returned no metadata at all while it was empty.
const siteLayout = read('app/(site)/layout.js') || '';
const orgSchema = read('lib/seo/buildOrganizationSchema.js') || '';
const usesEnvUrl = /metadataBase:\s*new URL\(SITE_URL\)/.test(siteLayout) && !/seo\??\.siteUrl/.test(siteLayout + orgSchema);
launch(usesEnvUrl, usesEnvUrl
	? 'site metadata (metadataBase, og:url, JSON-LD) uses NEXT_PUBLIC_SITE_URL'
	: 'app/(site)/layout.js or buildOrganizationSchema.js still reads SEO Settings siteUrl: use SITE_URL from utils/seo/siteUrl.js (starter 1.7.2)');

// ── Favicon set and OG image (spec 16 F28) ──────────────────────────────────
checkIcons();
await checkOgImage(env);

// ── Legal pages, SEO Settings email, SEO cache and page cache (spec 16 F6, F7, F29)
checkPrivacyDate();
checkAccessibility();
if (LAUNCH) await checkSeoEmail(env);
if (LAUNCH) {
	const seoFetch = read('utils/cms/fetchSeoSettings.js') || '';
	const seoCache = seoFetch.match(/revalidate:\s*(\d+)/)?.[1];
	blocker(seoCache === '300', seoCache === '300'
		? 'SEO settings cache raised for launch (fetchSeoSettings.js)'
		: `utils/cms/fetchSeoSettings.js ${seoCache ? `caches for ${seoCache} s` : 'has no revalidate value'}: set revalidate to 300 for launch`);
	checkPageCache();
}

// ── Client Insights (decision 0018) ─────────────────────────────────────────
checkInsights(env);
await checkJourneyStore(env);

// ── Buttons (decision 0026) ─────────────────────────────────────────────────
// The look lives in buttonStyles.js since 1.7.2; a project from before the
// split still has it (and the marker) in ButtonLink.js, so read both.
const buttonStyles =
	(read('components/ui/buttonStyles.js') || '') + (read('components/ui/ButtonLink.js') || '');
blocker(!/STARTER TEMPLATE BUTTON/.test(buttonStyles), 'ButtonLink styled for this client (run /theme: buttonStyles.js)', 'button-styles');

// ── Theme ───────────────────────────────────────────────────────────────────
const tw = read('tailwind.config.js') || '';
warn(!/#025088/.test(tw), 'Theme applied (starter default palette replaced — run /theme)', 'theme');

// ── Dev pages hidden on the live domain (spec 16 F8) ────────────────────────
checkDevPages(env);
checkCors(env);

// ── /design/checklist still present ─────────────────────────────────────────
blocker(!existsSync(P('app/(site)/design/checklist/page.js')), 'Remove app/(site)/design/checklist at launch (the whole folder)', 'design-checklist');

// ── Pages still on the title-only placeholder ───────────────────────────────
const placeholderPages = pageFiles().filter((f) => {
	const txt = read(f) || '';
	return /data\?\.(page\?\.)?title \?\?/.test(txt) && !/@\/components\/sections\//.test(txt);
});
warn(placeholderPages.length === 0, placeholderPages.length ? `pages still on the placeholder: ${placeholderPages.map((f) => (f === 'app/(site)/page.js' ? 'home' : f.replace('app/(site)/', '').replace('/page.js', ''))).join(', ')}` : 'every page renders real sections', 'placeholder-pages');

// ── Page registration in sync ───────────────────────────────────────────────
checkRegistration();

// ── Seed files (copy that npm run seed puts into Sanity) ────────────────────
checkSeedFiles();

// ── JSON shape checks (decision 0030, B22) ──────────────────────────────────
checkJsonShapes();

// ── Tailwind classes (spec 16 B12) ──────────────────────────────────────────
await checkClassNames();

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

// /design and the ✦ badge show on localhost and the preview host only
// (data/config/designHosts.mjs); /handbook and /start-here are dev-only.
// Reads the code for the gates, and under --launch confirms the live site
// URL's host (www and apex) is not a design host.
function checkDevPages(env) {
	const strip = (t) => (t || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
	const gated = /isDesignHost\(/.test(strip(read('app/(site)/design/layout.js'))) && /notFound\(\)/.test(strip(read('app/(site)/design/layout.js')));
	const badge = /isDesignHost\(/.test(strip(read('components/design/DesignSystemBadge.js')));
	const devOnly = ['app/handbook/route.js', 'app/start-here/route.js']
		.filter((f) => existsSync(P(f)))
		.every((f) => /NODE_ENV\s*===\s*'production'/.test(strip(read(f))));
	const problems = [
		!gated && 'app/(site)/design/layout.js does not 404 off the design hosts',
		!badge && 'DesignSystemBadge does not check the host',
		!devOnly && '/handbook or /start-here is not dev-only',
	].filter(Boolean);
	if (LAUNCH && env?.NEXT_PUBLIC_SITE_URL) {
		let host = '';
		try {
			host = new URL(env.NEXT_PUBLIC_SITE_URL).hostname.toLowerCase();
		} catch {
			// reported by checkSiteUrl
		}
		if (host && [host, host.replace(/^www\./, '')].some(isDesignHost)) problems.push(`${host} counts as a design host in data/config/designHosts.mjs`);
	}
	launch(problems.length === 0, problems.length
		? `dev pages would show on the live site: ${problems.join('; ')} (starter 1.7.2)`
		: '/design and ✦ hidden on the live domain, /handbook and /start-here dev-only');
}

// --launch only (spec 16 B14): Sanity's CORS origins are exactly
// http://localhost:3000, the apex and www (lib/cors.mjs compares; extra and
// missing origins are named). Reads them with `sanity cors list`, which uses
// Jordan's Sanity login (the project's API tokens can't read CORS). Read-only.
function checkCors(env) {
	if (!LAUNCH || !env?.NEXT_PUBLIC_SANITY_PROJECT_ID || !env?.NEXT_PUBLIC_SITE_URL) return; // missing values already block
	let host = '';
	try {
		host = new URL(env.NEXT_PUBLIC_SITE_URL).hostname;
	} catch {
		return; // reported by checkSiteUrl
	}
	const win = process.platform === 'win32';
	const run = spawnSync(win ? 'npx sanity cors list --project ' + env.NEXT_PUBLIC_SANITY_PROJECT_ID : 'npx', win ? [] : ['sanity', 'cors', 'list', '--project', env.NEXT_PUBLIC_SANITY_PROJECT_ID], { encoding: 'utf8', shell: win, timeout: 60000 });
	const origins = parseCorsList(run.stdout);
	if (run.status !== 0 || !origins.length) {
		blocker(false, "can't read Sanity CORS origins with the Sanity CLI: run npx sanity login, then rerun (or check sanity.io/manage → API → CORS origins by hand, B3)", 'cors-origins');
		return;
	}
	const r = compareCors(origins, expectedOrigins(host));
	blocker(r.ok, describeCors(r), 'cors-origins');
}

// Production URL: required (sitemap, metadataBase, og:url, canonical URLs and
// JSON-LD use it) and must be the real https address, not a placeholder.
function checkSiteUrl(url) {
	if (!url) {
		blocker(false, 'NEXT_PUBLIC_SITE_URL is set (without it the sitemap falls back to example.com and page metadata to the Vercel or localhost URL; new-client sets it from --domain)');
		return;
	}
	blocker(true, 'NEXT_PUBLIC_SITE_URL is set');
	launch(/^https:\/\//.test(url) && !/example\.com|localhost/.test(url),
		'NEXT_PUBLIC_SITE_URL is the live https address (not http, localhost or example.com)');
	if (LAUNCH) {
		let host = '';
		try {
			host = new URL(url).hostname.toLowerCase();
		} catch {
			// reported as not a live https address above
		}
		blocker(host.startsWith('www.') && !NOT_CLIENT_HOST.test(host),
			"NEXT_PUBLIC_SITE_URL is the client's www address (https://www.<domain>, not the preview subdomain or a vercel.app URL)");
	}
}

// The contact form's sender (contactConfig.email.fromDomain) and inbox. Empty
// fromDomain = Resend's test sender (development). At launch it must be the
// client's verified mail.<domain>, and CLIENT_EMAIL the client's own inbox.
async function checkEmail(env, contact) {
	const fromDomain = (contact.match(/fromDomain:\s*'([^']*)'/)?.[1] || '').trim().toLowerCase();
	if (!LAUNCH) {
		warn(!!fromDomain, fromDomain
			? `contact form sends from ${fromDomain}`
			: 'contact form sends from the Resend test sender (email.fromDomain empty): fine in development, npm run email-domain at final review', 'email-from-domain');
		return;
	}
	const clientEmail = env?.CLIENT_EMAIL || '';
	blocker(!!clientEmail && !/@latzwebdesign\.com$/i.test(clientEmail.trim()),
		"CLIENT_EMAIL is the client's own inbox (live forms go there; not the plus-address Resend login or any @latzwebdesign.com address)");
	if (!fromDomain || NOT_CLIENT_HOST.test(fromDomain)) {
		blocker(false, fromDomain
			? `email.fromDomain is ${fromDomain}: it must be the client's mail.<domain> (npm run email-domain)`
			: 'email.fromDomain is set in data/config/contact.js (npm run email-domain, then -- --verify)');
		return;
	}
	const apiKey = env?.RESEND_API_KEY;
	if (!apiKey) return; // RESEND_API_KEY already blocks above
	try {
		const { Resend } = await import('resend');
		const { data, error } = (await Promise.race([new Resend(apiKey).domains.list(), timeout(15000)])) || {};
		if (error) {
			blocker(false, error.name === 'restricted_api_key'
				? `can't check ${fromDomain} in Resend: RESEND_API_KEY is sending-only (use the client's full-access key)`
				: `can't check ${fromDomain} in Resend (${error.name})`);
			return;
		}
		const domain = (data?.data || []).find((d) => d.name === fromDomain);
		blocker(domain?.status === 'verified', domain
			? `${fromDomain} is ${domain.status} in Resend${domain.status === 'verified' ? '' : ' (npm run email-domain -- --verify)'}`
			: `${fromDomain} isn't in this Resend account (npm run email-domain)`);
	} catch (error) {
		blocker(false, `can't check ${fromDomain} in Resend (${error?.code || error?.name || 'error'})`);
	}
}

// Leads must never be public (path IDs: submitContactForm.js, sanity/leads.js).
// Three queries: unauthenticated (what anyone can read), and with the editor
// token all leads and leads with a root ID (made before path IDs, or by hand).
// Counts only. With no lead at all "0 public" proves nothing, so it is not a ✓:
// one test submission first (spec 16 F18).
async function checkLeads(env) {
	if (!env?.NEXT_PUBLIC_SANITY_PROJECT_ID) return; // already a blocker
	const query = (groq, token) => sanityQuery(env, groq, token);
	let open; // the public count, 0 for a private dataset, undefined if unknown
	try {
		const res = await query('count(*[_type == "contactForm"])');
		open = res.status === 401 || res.status === 403 ? 0 : res.result;
		if (open === undefined) blocker(false, `couldn't query Sanity for public leads (HTTP ${res.status})`, 'leads-public');
	} catch (error) {
		blocker(false, `couldn't query Sanity for public leads (${error?.code || error?.name || 'error'})`, 'leads-public');
	}
	if (!env?.SANITY_API_TOKEN) {
		// SANITY_API_TOKEN is already a blocker; report the public count alone.
		if (open !== undefined) blocker(open === 0, open === 0 ? '0 leads publicly readable (no token to count them all)' : `${open} lead(s) publicly readable: delete or re-create them with a leads.<uuid> ID`, 'leads-public');
		return;
	}
	try {
		const all = await query('count(*[_type == "contactForm" && !(_id in path("drafts.**"))])', env.SANITY_API_TOKEN);
		if (all.result === undefined) {
			blocker(false, `couldn't count leads (HTTP ${all.status})`, 'leads-count');
		} else if (all.result === 0) {
			blocker(false, 'no leads yet: send one test submission from the site, then rerun (with no lead, "0 public" proves nothing)', 'leads-count');
		} else if (open !== undefined) {
			blocker(open === 0, open === 0
				? `${all.result} lead(s), 0 public`
				: `${all.result} lead(s), ${open} publicly readable: delete or re-create them with a leads.<uuid> ID`, 'leads-public');
		}
	} catch (error) {
		blocker(false, `couldn't count leads (${error?.code || error?.name || 'error'})`, 'leads-count');
	}
	try {
		const root = await query('count(*[_type == "contactForm" && !(_id in path("leads.**")) && !(_id in path("drafts.**"))])', env.SANITY_API_TOKEN);
		blocker(root.result === 0, root.result === 0
			? 'every lead has a private leads.<uuid> ID'
			: root.result === undefined
				? `couldn't count root-ID leads (HTTP ${root.status})`
				: `${root.result} lead(s) with a public root ID (test leads from before 1.7.0?): delete them in Studio`);
	} catch (error) {
		blocker(false, `couldn't count root-ID leads (${error?.code || error?.name || 'error'})`);
	}
}

// Real business name (spec 16 F20): the name new-client wrote into the Studio
// title and the contact emails matches SEO Settings → Site Name (the name on the
// site, in titles and JSON-LD). Compared without case or spacing differences;
// the names themselves are not printed.
async function checkSiteName(env, studioTitle, contactName) {
	if (!env?.NEXT_PUBLIC_SANITY_PROJECT_ID) return; // already a blocker
	const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
	try {
		const { status, result } = await sanityQuery(env, '*[_type == "seoSettings" && _id == "seoSettings"][0].siteName');
		if (status !== 200) throw { code: `HTTP ${status}` };
		const site = norm(result);
		const differs = [norm(studioTitle) !== site && 'sanity/branding.js studioTitle', norm(contactName) !== site && 'data/config/contact.js branding.name'].filter(Boolean);
		blocker(site !== '' && differs.length === 0, !site
			? 'SEO Settings has no Site Name: add the business name in Studio'
			: differs.length
				? `business name differs from SEO Settings → Site Name in ${differs.join(' and ')}: make them the same`
				: 'real business name set: Studio title and contact emails match SEO Settings → Site Name', 'site-name');
	} catch (error) {
		blocker(false, `couldn't check SEO Settings' Site Name (${error?.code || error?.name || 'error'})`, 'site-name');
	}
}

// One GROQ query against the client's dataset (published content). Counts and
// booleans only are ever reported from the result.
async function sanityQuery(env, groq, token) {
	const dataset = env?.NEXT_PUBLIC_SANITY_DATASET || 'production';
	const url = `https://${env.NEXT_PUBLIC_SANITY_PROJECT_ID}.api.sanity.io/${SANITY_API_VERSION}/data/query/${dataset}?query=${encodeURIComponent(groq)}`;
	const res = await Promise.race([
		fetch(url, token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
		timeout(15000),
	]);
	return { status: res.status, result: res.ok ? (await res.json())?.result : undefined };
}

const sha256 = (rel) => (existsSync(P(rel)) ? createHash('sha256').update(readFileSync(P(rel))).digest('hex') : null);

// Favicons are files only (npm run icons from the brand mark): the starter's
// favicon.ico replaced, icon.png and apple-icon.png present, and no `icons`
// key in a layout (it duplicated the favicon tag and hid icon/apple-icon).
function checkIcons() {
	const missing = ['app/icon.png', 'app/apple-icon.png'].filter((f) => !existsSync(P(f)));
	const starterIco = sha256('app/favicon.ico') === STARTER_FAVICON_SHA256;
	const done = !starterIco && missing.length === 0;
	launch(done, done
		? 'favicon set from the brand mark (app/favicon.ico, icon.png, apple-icon.png)'
		: `favicon set not made (${[starterIco && "favicon.ico is the starter's", missing.length && `${missing.join(', ')} missing`].filter(Boolean).join('; ')}): npm run icons`, 'favicon-set');
	const iconKey = ['app/layout.js', 'app/(site)/layout.js'].filter((f) => /\bicons\s*:/.test(read(f) || ''));
	launch(iconKey.length === 0, iconKey.length
		? `${iconKey.join(', ')} sets an icons key: remove it (favicons are files only)`
		: 'no icons key in the layouts (favicons from files only)');
}

// OG image rule (utils/seo/ogImage.js): page SEO image → SEO Settings →
// public/images/og/default-og.jpg. The starter's default is Latz artwork, so
// at launch SEO Settings must have a Default OG Image unless the file was
// replaced. An app/opengraph-image.* file never reaches a page: flag it.
async function checkOgImage(env) {
	const fileRoute = safeFiles('app').filter((f) => /^(opengraph|twitter)-image\./.test(f));
	launch(fileRoute.length === 0, fileRoute.length
		? `app/${fileRoute.join(', app/')}: remove it (page metadata replaces it; the default OG image lives in public/images/og/)`
		: 'no file-based OG image in app/ (one OG image rule)');
	const starterOg = sha256('public/images/og/default-og.jpg') === STARTER_OG_SHA256;
	if (!starterOg) {
		launch(existsSync(P('public/images/og/default-og.jpg')), 'default OG image is this client\'s (public/images/og/default-og.jpg)');
		return;
	}
	if (!LAUNCH) {
		warn(false, "default OG image is the starter's: set SEO Settings → Default OG Image (1200x630) before launch; --launch checks Sanity", 'og-image');
		return;
	}
	if (!env?.NEXT_PUBLIC_SANITY_PROJECT_ID) return; // already a blocker
	try {
		const { result } = await sanityQuery(env, 'defined(*[_type == "seoSettings" && _id == "seoSettings"][0].ogImage.asset)');
		blocker(result === true, result === true
			? 'SEO Settings has a Default OG Image'
			: "SEO Settings has no Default OG Image and public/images/og/default-og.jpg is the starter's: every share would show Latz artwork. Upload one (1200x630) in Studio, or replace the file");
	} catch (error) {
		blocker(false, `couldn't check SEO Settings' OG image (${error?.code || error?.name || 'error'})`);
	}
}

// Page cache (spec 16 F29): every page and layout `revalidate` and fetchContent's
// published-content cache are 10 s while building; raised to PAGE_CACHE_MIN at
// launch. The lowest value in a route wins, so all of them count. Only page and
// layout files are read: Next ignores `revalidate` exported anywhere else.
function checkPageCache() {
	const low = [];
	const walk = (rel) => {
		for (const e of existsSync(P(rel)) ? readdirSync(P(rel), { withFileTypes: true }) : []) {
			const f = `${rel}/${e.name}`;
			if (e.isDirectory()) walk(f);
			else if (/^(page|layout)\.js$/.test(e.name)) {
				const n = (read(f) || '').match(/export const revalidate\s*=\s*(\d+)/)?.[1];
				if (n !== undefined && Number(n) < PAGE_CACHE_MIN) low.push(`${f} (${n} s)`);
			}
		}
	};
	walk('app/(site)');
	const fc = (read('utils/cms/fetchContent.js') || '').match(/revalidate:\s*isDraftMode\s*\?\s*0\s*:\s*(\d+)/)?.[1];
	if (fc === undefined || Number(fc) < PAGE_CACHE_MIN) low.push(`utils/cms/fetchContent.js (${fc ?? '?'} s)`);
	blocker(low.length === 0, low.length
		? `page cache still at build value in ${low.join(', ')}: set ${PAGE_CACHE_MIN} for launch (runbook B4)`
		: `page cache raised for launch (${PAGE_CACHE_MIN} s or more)`);
}

// The privacy policy's effective date must be reviewed per client.
function checkPrivacyDate() {
	const policy = read('app/(site)/legal/privacy-policy/page.js') || '';
	const date = policy.match(/effectiveDate\s*=\s*'([^']*)'/)?.[1];
	if (!date) return;
	launch(date !== STARTER_PRIVACY_DATE, date === STARTER_PRIVACY_DATE
		? `privacy policy effective date is still the starter's (${STARTER_PRIVACY_DATE}): review the policy and set the client's date`
		: `privacy policy effective date set (${date})`, 'privacy-date');
}

// The accessibility statement (spec 16 F6): the starter once shipped a page that
// said only "accessibility". A real statement names the standard it aims for.
function checkAccessibility() {
	const page = read('app/(site)/legal/accessibility/page.js') || '';
	const stub = !page || /<Section>\s*accessibility\s*<\/Section>/i.test(page) || !/WCAG/.test(page);
	blocker(!stub, stub
		? 'app/(site)/legal/accessibility/page.js is a stub: copy the starter 1.7.2 statement (or /legal)'
		: 'accessibility statement written');
}

// SEO Settings email (spec 16 F7): the public address on the footer, legal pages
// and JSON-LD. A @latzwebdesign.com stand-in or an empty one must not go live.
// Read without a token (SEO Settings is public); the value is never printed.
async function checkSeoEmail(env) {
	if (!env?.NEXT_PUBLIC_SANITY_PROJECT_ID) return; // already a blocker
	try {
		const { status, result } = await sanityQuery(env, '*[_type == "seoSettings" && _id == "seoSettings"][0].email');
		if (status !== 200) throw { code: `HTTP ${status}` };
		const email = typeof result === 'string' ? result.trim().toLowerCase() : '';
		const ours = /@latzwebdesign\.com$/.test(email);
		blocker(email !== '' && !ours, !email
			? 'SEO Settings has no email: add the client\'s public email in Studio (footer, legal pages, JSON-LD)'
			: ours
				? 'SEO Settings email is a @latzwebdesign.com address: set the client\'s public email in Studio'
				: 'SEO Settings email is the client\'s own');
	} catch (error) {
		blocker(false, `couldn't check SEO Settings' email (${error?.code || error?.name || 'error'})`);
	}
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
		launch(honeypot !== 'f_starter', honeypot === 'f_starter'
			? "honeypot field is still the starter placeholder 'f_starter' (new-client sets a random one; set f_ + 6 random characters by hand)"
			: 'honeypot field name is unique to this client', 'honeypot-placeholder');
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
// contain the host). A warning while building, a blocker under --launch.
async function checkJourneyStore(env) {
	const url = process.env.DATABASE_URL || env?.DATABASE_URL;
	if (!url) return; // checkInsights already warned
	let sql;
	try {
		const { neon } = await import('@neondatabase/serverless');
		sql = neon(url);
	} catch (error) {
		launch(false, `journey store: couldn't load the database driver (${error?.code || error?.name || 'error'})`);
		return;
	}
	try {
		const rows = await Promise.race([
			sql.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('sessions', 'events') ORDER BY table_name"),
			timeout(15000),
		]);
		const tables = rows.map((r) => r.table_name);
		const missing = ['events', 'sessions'].filter((t) => !tables.includes(t));
		if (missing.length) {
			launch(false, `journey store reachable, but table(s) missing: ${missing.join(', ')} (run npm run insights-db)`);
			return;
		}
		const [{ n }] = await Promise.race([sql.query('SELECT count(*)::int AS n FROM sessions'), timeout(15000)]);
		launch(true, `journey store reachable: tables ${tables.join(', ')} · ${n} session${n === 1 ? '' : 's'} recorded`);
	} catch (error) {
		launch(false, `journey store: couldn't connect (${error?.code || error?.name || 'error'}). Check DATABASE_URL in .env.local is Neon's current one`);
	}
}

// Tracking, attribution and the journey store. Files read as text, like above.
function checkInsights(env) {
	const strip = (txt) => (txt || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
	const shell = strip(read('components/layout/SiteShell.js'));
	blocker(/<InsightsCapture\b/.test(shell), 'InsightsCapture is in SiteShell (lead source, journeys and events are recorded)');
	const route = strip(read('pages/api/submitContactForm.js'));
	launch(/cleanAttribution\(/.test(route) && /\.\.\.attribution/.test(route), 'contact route saves attribution on the lead (cleanAttribution)');
	const oldCta = ['components/ui/ButtonLink.js', 'components/layout/navigation/DesktopNavbar.js', 'components/layout/navigation/MobileNavbar.js']
		.filter((f) => /CTA Click - /.test(strip(read(f))));
	launch(oldCta.length === 0, oldCta.length ? `old 'CTA Click - …' tracking is back in ${oldCta.join(', ')} (use trackCtaClick: 2-property limit)` : 'CTA clicks use cta_click');
	let crons = [];
	try { crons = JSON.parse(read('vercel.json') || '{}').crons || []; } catch { /* reported below */ }
	launch(crons.some((cron) => cron.path === '/api/insights/cleanup'), 'vercel.json runs the monthly journey cleanup (/api/insights/cleanup)');
	if (env) {
		launch(!!env.DATABASE_URL, env.DATABASE_URL ? 'DATABASE_URL is set (journey store)' : "DATABASE_URL not set: journeys are not stored. Expected during development; at launch, after moving the project to the client's Pro team, add Neon there, copy Neon's DATABASE_URL into .env.local by hand, then npm run insights-db");
		launch(!!env.CRON_SECRET, env.CRON_SECRET ? 'CRON_SECRET is set (journey cleanup)' : 'CRON_SECRET not set: the 13-month journey cleanup refuses to run');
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
// Only `_todo` is open work (spec 16 F19); `_note`s are listed, never warned about.
function checkSeedFiles() {
	const index = read('sanity/schemaTypes/index.js') || '';
	const slugs = [...index.matchAll(/^import (\w+)Page from/gm)].map((m) => m[1].replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^-/, ''));
	const have = new Set(safeFiles('docs/seed').filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')));
	for (const slug of slugs) warn(have.has(slug), have.has(slug) ? `docs/seed/${slug}.json exists` : `no docs/seed/${slug}.json (that page's copy is not seeded: npm run seed -- --init ${slug})`, `seed-file:${slug}`);
	let open = 0;
	for (const f of have) {
		try {
			const { todos, notes } = readSeedNotes(JSON.parse(read(`docs/seed/${f}.json`)));
			open += todos;
			for (const n of notes) seedNotes.push(`docs/seed/${f}.json ${n.path} ${n.key}: ${n.text}`);
		} catch {
			warn(false, `docs/seed/${f}.json is not valid JSON`, `seed-json:${f}`);
		}
	}
	if (have.size) warn(open === 0, open ? `${open} open _todo in docs/seed/ (npm run seed -- --dry-run --offline lists them)` : 'no open _todo in docs/seed/', 'seed-todos');
	if (have.size) hint = 'Is the copy in Sanity yet? npm run seed -- --dry-run says "nothing to do" once it is.';
}
// Every file a docs/schemas/index.json glob matches is validated against its
// schema (docs/schemas/examples/ never matches; npm run validate -- --examples
// tests those). No matching file adds no line, so a plain starter is unchanged.
function checkJsonShapes() {
	const files = registeredFiles(ROOT);
	if (!files.length) return;
	const broken = compileAll(ROOT);
	if (broken.length) {
		blocker(false, `a schema in docs/schemas/ doesn't compile: ${broken[0]}`, 'json-schemas');
		return;
	}
	for (const { file, schema } of files) {
		const { ok, errors } = validateFile(ROOT, file, schema);
		const first = errors.slice(0, 3).map((e) => `${e.path} ${e.message}`).join('; ');
		blocker(ok, ok
			? `${file} matches ${schema}`
			: `${file} doesn't match ${schema}: ${first}${errors.length > 3 ? ` (+${errors.length - 3} more)` : ''}; npm run validate lists all`, `json-shape:${file}`);
	}
}

// Classes Tailwind makes no CSS for, and arbitrary values (scripts/lib/classes.mjs;
// docs/conventions/check.md). Warnings: npm run report lists every one.
async function checkClassNames() {
	let r;
	try {
		r = await checkClasses(ROOT);
	} catch (error) {
		warn(false, `couldn't run the Tailwind class check (${error.message})`, 'undefined-classes');
		return;
	}
	const list = (xs) => xs.slice(0, 3).map((x) => `${x.cls} (${x.file}:${x.line})`).join(', ') + (xs.length > 3 ? ` +${xs.length - 3} more` : '');
	warn(!r.undefined.length, r.undefined.length
		? `${r.undefined.length} class(es) Tailwind doesn't define, so they do nothing: ${list(r.undefined)}; npm run report lists all`
		: 'every className is a class Tailwind defines', 'undefined-classes');
	const marked = r.marked.length ? ` (${r.marked.length} marked arbitrary-ok)` : '';
	const bad = r.badMarkers.map((x) => `${x.file}:${x.line}`);
	warn(!r.arbitrary.length && !bad.length, r.arbitrary.length || bad.length
		? [r.arbitrary.length && `${r.arbitrary.length} arbitrary value(s): ${list(r.arbitrary)} (add a theme key, or arbitrary-ok: <reason> on the line)`, bad.length && `arbitrary-ok with no reason at ${bad.join(', ')}`].filter(Boolean).join('; ')
		: `no arbitrary values${marked}`, 'arbitrary-values');
}

const seedNotes = [];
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

	console.log(c.bold(LAUNCH ? '\nPre-launch check (--launch: launch items block)\n' : '\nPre-launch check\n'));
	for (const r of results) {
		const mark = r.ok ? c.green('✓') : r.level === 'blocker' ? c.red('✗') : c.yellow('!');
		console.log(`  ${mark} ${r.msg}`);
	}

	if (seedNotes.length) {
		console.log(c.bold(`\nNotes in docs/seed/ (information, not open work):`));
		for (const n of seedNotes) console.log(`  ${c.dim('·')} ${c.dim(n)}`);
	}
	if (hint) console.log(`\n  ${c.dim(hint)}`);

	console.log(c.bold('\nStill to do off the machine (check by hand):'));
	for (const m of [
		`Preview domain ${PREVIEW_HOST} removed from the Vercel project before the transfer (B1)`,
		`Sanity CORS origins have "allow credentials" on (--launch compares the origin list itself: exactly localhost:3000, apex, www; preview https://${PREVIEW_HOST} removed, B3)`,
		'Every .env.local value in Vercel (Production and Preview), FORM_TOKEN_SECRET and CRON_SECRET included; never an empty DATABASE_URL (Neon creates it)',
		'Journey store: project moved to the client\'s Pro team first (integrations don\'t move with a transfer), then Neon added there (D.C. region, All Environments, no deployment branches, no prefix; Default compute 0.25 CU in Neon\'s console; unused credentials marked Sensitive), npm run insights-db; the B4 cache commit deploys it',
		`/design loads on the preview https://${PREVIEW_HOST} (A4) and is a 404 on the live domain, with no ✦ badge (B5)`,
		'Vercel → Deployment Protection → Vercel Authentication = Standard Protection (production domains public); Web Analytics enabled',
		'Studio → SEO Settings: phone, email and site name filled in and published',
		'Invite the client in sanity.io/manage → Members',
		'Send a real contact form submission and confirm the email + the lead in Studio (Edit Content → Leads)',
		'Client Insights: live check with the two Neon queries (docs/specs/09-client-setup-runbook.md B5) and Vercel → Analytics → Events',
	]) console.log(`  ${c.dim('·')} ${m}`);

	console.log('');
	if (!LAUNCH) console.log(c.dim('At launch (runbook B4): npm run check -- --launch, where the launch items above become blockers.\n'));
	if (IS_STARTER && !LAUNCH) compareStarter(failedBlockers, failedWarns);
	if (failedBlockers.length) {
		console.log(c.red(`${failedBlockers.length} blocker(s) to fix before launch.`) + (failedWarns.length ? c.yellow(` ${failedWarns.length} warning(s).`) : ''));
		process.exit(1);
	}
	console.log(c.green('No blockers.') + (failedWarns.length ? c.yellow(` ${failedWarns.length} warning(s) to review.`) : ' Ready when the off-machine items are done.'));
}

// The starter itself always fails some checks (no .env.local, CLIENT_NAME, the
// template buttons...). scripts/lib/check-expected.json lists them by id (spec
// 16 F21); in the starter, check says whether this run matches or names what
// differs. A change that moves the starter's result updates that file in the
// same commit.
function compareStarter(failedBlockers, failedWarns) {
	let expected;
	try {
		expected = JSON.parse(read('scripts/lib/check-expected.json'));
	} catch {
		console.log(c.yellow('Starter: scripts/lib/check-expected.json missing or not valid JSON, so the result is not compared.\n'));
		return;
	}
	const diff = (level, actual, want) => {
		const have = new Set(actual.map((r) => r.id));
		const exp = new Set(want || []);
		return [
			...[...have].filter((id) => !exp.has(id)).map((id) => `new ${level}: ${id}`),
			...[...exp].filter((id) => !have.has(id)).map((id) => `expected ${level} gone: ${id}`),
		];
	};
	const diffs = [...diff('blocker', failedBlockers, expected.blockers), ...diff('warning', failedWarns, expected.warnings)];
	if (!diffs.length) {
		console.log(c.green(`Starter: matches the expected starter result (${failedBlockers.length} blockers, ${failedWarns.length} warnings; scripts/lib/check-expected.json).\n`));
		return;
	}
	console.log(c.yellow('Starter: differs from the expected starter result (scripts/lib/check-expected.json):'));
	for (const d of diffs) console.log(`  ${c.yellow('!')} ${d}`);
	console.log(c.dim('  Fix the starter, or update check-expected.json in the same commit if the change is intended.\n'));
}

await run();
