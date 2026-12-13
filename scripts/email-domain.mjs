#!/usr/bin/env node
// scripts/email-domain.mjs  (npm run email-domain)
// The contact form's sending domain, at final review (when Jordan has DNS
// access). Each client has its own Resend account (signed up as the plus
// address <you>+<slug>@latzwebdesign.com, decision 0027); RESEND_API_KEY is
// its full-access key.
//
//   npm run email-domain                 add mail.<domain> to Resend (only if it
//                                        isn't there yet) and print the DNS records
//   npm run email-domain -- --verify     check the public DNS first (each Resend record,
//                                        root SPF, _dmarc; changes nothing, any ✗ stops
//                                        here with exit 1), then ask Resend to verify; once
//                                        the domain is verified, write it into
//                                        data/config/contact.js email.fromDomain
//   --domain <client domain>             instead of the host of NEXT_PUBLIC_SITE_URL
//
// The records go on the mail. subdomain only, so the client's current website
// and email are untouched. Safe to run again: nothing is created twice, and
// contact.js is only written when Resend says verified. Reads RESEND_API_KEY
// and NEXT_PUBLIC_SITE_URL from .env.local itself (a real environment variable
// wins) and never prints the key. Talks to Resend: Jordan runs it, not Claude.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { c, fail, info, ok, parseArgs, step, warn } from './lib/args.mjs';
import { parseEnv } from './lib/seed.mjs';
import { checkDns } from './lib/dns.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTACT = path.join(ROOT, 'data/config/contact.js');
// Never a sending domain for a client: Latz's own, Resend's test sender, Vercel previews.
const FORBIDDEN = /(^|\.)(latzwebdesign\.com|resend\.dev|vercel\.app)$/i;

const args = parseArgs(process.argv.slice(2));

if (args.help || args.h) {
	console.log(`
${c.bold('npm run email-domain')}  the contact form's sending domain (final review)

  npm run email-domain                 add mail.<domain> to Resend, print the DNS records
  npm run email-domain -- --verify     check public DNS (every Resend record, root SPF,
                                       _dmarc), then Resend; when verified, write
                                       email.fromDomain in data/config/contact.js
  --domain <client domain>             default: the host of NEXT_PUBLIC_SITE_URL

Needs RESEND_API_KEY (the client's Resend account, full access) in .env.local.
`);
	process.exit(0);
}

const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
if (pkg.name === 'latz-starter') fail('email-domain is for client projects. This is the starter.');

// ── Settings ────────────────────────────────────────────────────────────────

const fileEnv = existsSync(path.join(ROOT, '.env.local')) ? parseEnv(readFileSync(path.join(ROOT, '.env.local'), 'utf8')) : {};
const env = (key) => process.env[key] || fileEnv[key] || '';

const apiKey = env('RESEND_API_KEY');
if (!apiKey) fail('RESEND_API_KEY is not set (.env.local). Use the client\'s Resend account full-access key.');

const hostOf = (value) => {
	try {
		return new URL(/^https?:\/\//.test(value) ? value : `https://${value}`).hostname.toLowerCase();
	} catch {
		return '';
	}
};

const source = typeof args.domain === 'string' ? args.domain : env('NEXT_PUBLIC_SITE_URL');
const clientHost = hostOf(source).replace(/^www\./, '');
if (!clientHost) fail('No domain: set NEXT_PUBLIC_SITE_URL in .env.local (https://www.<domain>) or pass --domain <domain>.');
const domain = clientHost.startsWith('mail.') ? clientHost : `mail.${clientHost}`;
if (FORBIDDEN.test(domain) || !domain.includes('.', 'mail.'.length)) {
	fail(`${domain} can't be a client's sending domain. Pass the client's own domain: npm run email-domain -- --domain clientdomain.com`);
}

const { Resend } = await import('resend');
const resend = new Resend(apiKey);

// Resend returns { data, error } instead of throwing.
const call = async (what, promise) => {
	let result;
	try {
		result = await promise;
	} catch (error) {
		fail(`Resend: couldn't ${what} (${error?.message || error}).`);
	}
	const { data, error } = result || {};
	if (error) {
		if (error.name === 'restricted_api_key') {
			fail('This RESEND_API_KEY can only send emails. Use a full-access key from the client\'s Resend account.');
		}
		fail(`Resend: couldn't ${what} (${error.name}: ${error.message}).`);
	}
	return data;
};

// The record's name relative to the client's domain (what a registrar's Name
// or Host box takes: "send.mail", not "send.mail.client.com"). Resend may
// return it full, relative to the client domain, or relative to mail.<domain>,
// so it is brought to the client-domain form every time.
const SUB = 'mail';
const apex = domain.slice(SUB.length + 1); // the client domain, without mail.
const relativeName = (name = '') => {
	let lower = String(name).toLowerCase().replace(/\.$/, '');
	if (lower === apex) return '@';
	if (lower.endsWith(`.${apex}`)) lower = lower.slice(0, -(apex.length + 1));
	if (lower === SUB || lower.endsWith(`.${SUB}`)) return lower;
	return lower ? `${lower}.${SUB}` : SUB;
};

// One block per record, in the order a registrar's form asks: Type, Name,
// Priority (MX only), Data. Copy each value exactly as printed.
const printRecords = (records = []) => {
	if (!records.length) {
		warn('Resend returned no DNS records.');
		return;
	}
	console.log(`\n    Add these ${records.length} records in ${c.bold(apex)}'s DNS (all under mail., nothing else on the domain changes).`);
	console.log(`    Name is relative to ${apex}: the registrar adds ${apex} itself. TTL: the shortest it offers.\n`);
	records.forEach((r, i) => {
		const status = r.status === 'verified' ? c.green(r.status) : c.yellow(r.status || 'pending');
		console.log(`    ${c.bold(`Record ${i + 1} of ${records.length}`)}  ${c.dim(r.record || '')} · ${status}`);
		console.log(`      Type      ${r.type}`);
		console.log(`      Name      ${relativeName(r.name)}`);
		if (r.priority !== undefined && r.priority !== null) console.log(`      Priority  ${r.priority}`);
		console.log(`      Data      ${r.value}\n`);
	});
	info(`Keep the client's existing DMARC record: never add a second _dmarc.${apex}.`);
	info(`Then check against Google's DNS, not the registrar screen: nslookup -type=TXT ${apex} 8.8.8.8 and nslookup -type=TXT _dmarc.${apex} 8.8.8.8 (runbook A6).`);
};

// ── Run ─────────────────────────────────────────────────────────────────────

console.log(c.bold(`\nContact form sending domain: ${domain}`) + c.dim(args.verify ? '  (verify)' : ''));

step(1, 'Resend');
const list = await call('list the domains', resend.domains.list());
let found = (list?.data || []).find((d) => d.name === domain);

if (!found) {
	if (args.verify) fail(`${domain} isn't in this Resend account yet. Run npm run email-domain first.`);
	found = await call(`add ${domain}`, resend.domains.create({ name: domain, region: 'us-east-1' }));
	ok(`${domain} added to Resend`);
} else {
	ok(`${domain} is already in this Resend account (${found.status})`);
}

// --verify: public DNS first (spec 16 B13). Read-only; any ✗ stops here, so
// Resend's verify is only asked once the records are really there.
if (args.verify) {
	const before = await call(`read ${domain}`, resend.domains.get(found.id));
	const records = (before?.records || []).map((r) => {
		const rel = relativeName(r.name);
		return { ...r, fullName: rel === '@' ? apex : `${rel}.${apex}` };
	});
	step(2, 'Public DNS (Google 8.8.8.8)');
	const dnsReport = await checkDns({ records, apex });
	for (const row of dnsReport.rows) console.log(`    ${row.ok ? c.green('✓') : c.red('✗')} ${row.label}  ${c.dim(row.detail)}`);
	if (!records.length) warn('Resend returned no DNS records to check.');
	if (!dnsReport.ok) {
		console.log("\n  DNS isn't right yet, so Resend was not asked to verify and data/config/contact.js is unchanged.");
		console.log(`  Fix the ✗ rows at the registrar (runbook A6), wait for them to spread, then run ${c.bold('npm run email-domain -- --verify')} again.\n`);
		process.exit(1);
	}
	await call(`start verifying ${domain}`, resend.domains.verify(found.id));
}

const detail = await call(`read ${domain}`, resend.domains.get(found.id));

if (!args.verify) {
	printRecords(detail?.records);
	console.log(`\n  Then: ${c.bold('npm run email-domain -- --verify')} (verification takes under a minute to an hour: rerun until verified).\n`);
	process.exit(0);
}

step(args.verify ? 3 : 2, 'Contact config');
if (detail?.status !== 'verified') {
	warn(`Resend says ${detail?.status || 'unknown'}: not verified yet. data/config/contact.js is unchanged.`);
	printRecords(detail?.records);
	console.log(`  Run ${c.bold('npm run email-domain -- --verify')} again once the records have spread.\n`);
	process.exit(1);
}

const contact = readFileSync(CONTACT, 'utf8');
const field = /fromDomain:\s*'[^']*'/;
if (!field.test(contact)) fail("data/config/contact.js has no fromDomain: '' line in its email block. Add it, then rerun.");
const updated = contact.replace(field, `fromDomain: '${domain}'`);
if (updated === contact) {
	ok(`data/config/contact.js already sends from ${domain}`);
} else {
	writeFileSync(CONTACT, updated);
	ok(`data/config/contact.js: email.fromDomain = '${domain}'`);
}
console.log(`\n  ${domain} is verified. Commit data/config/contact.js, then switch CLIENT_EMAIL to the client's inbox at launch.\n`);
