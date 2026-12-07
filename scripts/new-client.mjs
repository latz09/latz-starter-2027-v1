#!/usr/bin/env node
// scripts/new-client.mjs
// Creates a new client project from this starter, in one go:
//
//   1. Copies the starter (committed files of the current branch) into a new folder
//   2. Sets the client name (package.json, Studio title, contact form)
//   3. npm ci
//   4. Sanity: creates the client's own organization + project + dataset,
//      deletes Sanity's default http://localhost:3333 CORS origin, adds ours,
//      creates the viewer and editor API tokens
//   5. Writes .env.local (Sanity values + a fresh FORM_TOKEN_SECRET for the
//      contact form's spam guard + a fresh CRON_SECRET for the journey cleanup)
//   6. git init + first commit (nothing is pushed)
//
// Run from your local clone of the starter:
//
//   npm run new-client -- --name "Acme Cleaning Co"
//   npm run new-client -- --name "Acme Cleaning Co" --domain acmecleaning.com
//
// Options:
//   --name "Client Name"   required
//   --dir <path>           target folder (always wins). Without it:
//                          <LATZ_CLIENTS_DIR>/<current year>/<client-slug> if that
//                          environment variable is set (the year folder is created
//                          if needed), else ../<client-slug>, next to the starter
//   --domain <domain>      live domain, added to Sanity CORS (https://domain + https://www.domain).
//                          The dev preview origin https://<client-slug>.latzwebdesign.com is
//                          always added (decision 0021); it comes off at launch (runbook B3)
//   --org <orgId>          use an existing Sanity organization instead of creating one
//   --skip-sanity          copy + install + commit only, no Sanity provisioning
//   --skip-install         skip npm ci (Sanity steps need it, so this implies --skip-sanity)
//
// Needs: Node >= 22.12, git, and a Sanity login (the script runs
// `sanity login` for you if you're logged out).

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STARTER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ── helpers ────────────────────────────────────────────────────────────────

const c = {
	bold: (s) => `\x1b[1m${s}\x1b[0m`,
	green: (s) => `\x1b[32m${s}\x1b[0m`,
	yellow: (s) => `\x1b[33m${s}\x1b[0m`,
	red: (s) => `\x1b[31m${s}\x1b[0m`,
	dim: (s) => `\x1b[2m${s}\x1b[0m`,
};

const step = (n, msg) => console.log(`\n${c.bold(`[${n}]`)} ${msg}`);
const ok = (msg) => console.log(`    ${c.green('✓')} ${msg}`);
const warn = (msg) => console.log(`    ${c.yellow('!')} ${msg}`);
const fail = (msg) => {
	console.error(`\n${c.red('✗')} ${msg}\n`);
	process.exit(1);
};

function parseArgs(argv) {
	const args = {};
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (!a.startsWith('--')) continue;
		const key = a.slice(2);
		const next = argv[i + 1];
		if (next === undefined || next.startsWith('--')) args[key] = true;
		else {
			args[key] = next;
			i++;
		}
	}
	return args;
}

// Printed paths use forward slashes on every OS (they paste into Git Bash,
// PowerShell and the docs alike).
const showPath = (p) => p.split(path.sep).join('/');

const slugify = (s) =>
	s
		.toLowerCase()
		.replace(/['’]/g, '')
		.replace(/&/g, 'and')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');

// On Windows, npm and npx are .cmd shims, and Node refuses to spawn those
// without a shell. Run them through the shell there, with each argument
// quoted (client names have spaces, apostrophes, ampersands).
const IS_WIN = process.platform === 'win32';
const quoteWin = (a) => (/^[\w./:=@-]+$/.test(a) ? a : `"${String(a).replace(/"/g, '')}"`);

function spawnCmd(cmd, args, opts = {}) {
	if (IS_WIN && (cmd === 'npm' || cmd === 'npx')) {
		return spawnSync([cmd, ...args.map(quoteWin)].join(' '), { shell: true, ...opts });
	}
	return spawnSync(cmd, args, opts);
}

// Runs a command and returns stdout; throws on a non-zero exit. stderr
// streams to the terminal so prompts and spinners stay visible.
function run(cmd, args, opts = {}) {
	const result = spawnCmd(cmd, args, {
		encoding: 'utf8',
		stdio: ['inherit', 'pipe', 'inherit'],
		...opts,
	});
	if (result.error) throw result.error;
	if (result.status !== 0) {
		throw new Error(`${cmd} ${args.join(' ')} exited with code ${result.status}\n${result.stdout || ''}`);
	}
	return result.stdout;
}

// Runs a command fully interactive (login, installs). Returns exit status.
function runInteractive(cmd, args, opts = {}) {
	return spawnCmd(cmd, args, { stdio: 'inherit', ...opts }).status;
}

// The Sanity CLI prints a JSON object on --json, sometimes after other output.
function parseJsonOutput(out, what) {
	const start = out.indexOf('{');
	const end = out.lastIndexOf('}');
	if (start === -1 || end === -1) fail(`Couldn't read ${what} from the Sanity CLI output:\n${out}`);
	return JSON.parse(out.slice(start, end + 1));
}

const replaceInFile = (file, pairs) => {
	let s = readFileSync(file, 'utf8');
	for (const [from, to] of pairs) s = s.split(from).join(to);
	writeFileSync(file, s);
};

// JS string literal, safe for names like "Bob's Diner".
const jsString = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

// ── args ───────────────────────────────────────────────────────────────────

const args = parseArgs(process.argv.slice(2));
const clientName = typeof args.name === 'string' ? args.name.trim() : '';
if (!clientName) fail('Missing --name. Example: npm run new-client -- --name "Acme Cleaning Co"');

const slug = slugify(clientName);
// Where the client goes: --dir, else LATZ_CLIENTS_DIR/<year>/<slug>, else next to the starter.
const clientsDir = (process.env.LATZ_CLIENTS_DIR || '').trim();
let targetDir;
let targetSource;
if (typeof args.dir === 'string') {
	targetDir = path.resolve(args.dir);
	targetSource = '--dir';
} else if (clientsDir) {
	targetDir = path.resolve(clientsDir, String(new Date().getFullYear()), slug);
	targetSource = 'LATZ_CLIENTS_DIR';
} else {
	targetDir = path.resolve(STARTER_DIR, '..', slug);
	targetSource = 'next to the starter; LATZ_CLIENTS_DIR is not set';
}
const domain =
	typeof args.domain === 'string'
		? args.domain.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')
		: null;
// The client's Resend login and dev test inbox: a plus address on Jordan's own
// latzwebdesign.com mailbox (decision 0027). LATZ_EMAIL_USER is the part before
// the @ (a full address is cut back to that). Live forms never go here: at
// launch CLIENT_EMAIL is the client's inbox (runbook B3).
const emailUser = (process.env.LATZ_EMAIL_USER || '').trim().split('@')[0].split('+')[0];
const emailUserOk = /^[a-z0-9._-]+$/i.test(emailUser);
const plusAddress = `${emailUserOk ? emailUser : '<you>'}+${slug}@latzwebdesign.com`;
const skipInstall = Boolean(args['skip-install']);
const skipSanity = Boolean(args['skip-sanity']) || skipInstall;
const existingOrg = typeof args.org === 'string' ? args.org : null;

const [major] = process.versions.node.split('.').map(Number);
if (major !== 24) {
	fail(`Node ${process.versions.node} is not Node 24. The starter pins "engines": { "node": "24.x" } (npm ci refuses any other major): install Node 24 LTS system-wide, then rerun.`);
}

console.log(c.bold(`\nNew Latz client: ${clientName}`));
console.log(c.dim(`  folder: ${showPath(targetDir)} (${targetSource})`));
if (domain) console.log(c.dim(`  domain: ${domain}`));
else console.log(c.yellow('  ! No --domain: NEXT_PUBLIC_SITE_URL stays empty (the sitemap falls back to example.com). Set it by hand later.'));
if (skipSanity) console.log(c.dim('  Sanity: skipped'));
if (emailUserOk) console.log(c.dim(`  Resend login + dev test inbox: ${plusAddress}`));
else {
	console.log(
		c.yellow(
			`  ! LATZ_EMAIL_USER is ${emailUser ? 'not a plain mailbox name' : 'not set'}: the Resend login below shows as ${plusAddress}.\n` +
				"    Set it once in PowerShell, then restart VS Code and terminals:  [Environment]::SetEnvironmentVariable('LATZ_EMAIL_USER', '<you>', 'User')",
		),
	);
}

// ── 1. copy ────────────────────────────────────────────────────────────────

step(1, 'Copying the starter');

if (existsSync(targetDir)) fail(`${showPath(targetDir)} already exists. Pick another --dir or remove it.`);

// Starter state warnings: shown here and again at the end, where they can't
// scroll past unseen.
const starterWarnings = [];
const gitStatus = run('git', ['status', '--porcelain'], { cwd: STARTER_DIR }).trim();
if (gitStatus) {
	starterWarnings.push('The starter has uncommitted changes: only committed files (HEAD) were copied.');
	warn(starterWarnings.at(-1));
}

const starterPkg = JSON.parse(readFileSync(path.join(STARTER_DIR, 'package.json'), 'utf8'));
const starterVersion = starterPkg.version;
const starterCommit = run('git', ['rev-parse', '--short', 'HEAD'], { cwd: STARTER_DIR }).trim();
const starterBranch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: STARTER_DIR }).trim();
console.log(`    Copying branch ${c.bold(starterBranch)}`);
if (starterBranch !== 'main') {
	starterWarnings.push(
		`The starter is on "${starterBranch}", not main. Clients normally start from main (git checkout main, then git pull).`,
	);
	warn(starterWarnings.at(-1));
}

// A local git clone = exactly the committed tree of the starter's current
// branch: no node_modules, .next or .env.local. Works the same on Windows,
// macOS and Linux (no tar). The starter's history is dropped right after.
mkdirSync(path.dirname(targetDir), { recursive: true });
run('git', ['clone', '--quiet', '--no-hardlinks', STARTER_DIR, targetDir]);
rmSync(path.join(targetDir, '.git'), { recursive: true, force: true, maxRetries: 3 });
ok(`latz-starter v${starterVersion} (${starterCommit})`);

// ── 2. client name ─────────────────────────────────────────────────────────

step(2, 'Setting the client name');

const pkgPath = path.join(targetDir, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
pkg.name = slug;
pkg.version = '0.1.0';
// Starter-only scripts don't belong in a client project.
for (const s of ['new-client', 'bump']) delete pkg.scripts[s];
// Which starter this project began from, for /promote and future syncs.
pkg.latzStarter = { version: starterVersion, commit: starterCommit };
writeFileSync(pkgPath, `${JSON.stringify(pkg, null, '\t')}\n`);

const lockPath = path.join(targetDir, 'package-lock.json');
if (existsSync(lockPath)) {
	const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
	lock.name = slug;
	lock.version = '0.1.0';
	if (lock.packages?.['']) {
		lock.packages[''].name = slug;
		lock.packages[''].version = '0.1.0';
	}
	writeFileSync(lockPath, `${JSON.stringify(lock, null, '\t')}\n`);
}

replaceInFile(path.join(targetDir, 'sanity/branding.js'), [
	["studioTitle: 'CLIENT_NAME'", `studioTitle: ${jsString(clientName)}`],
]);
// Spam honeypot name (decision 0017): random per client, so bots can't learn
// it, and never a word browser autofill recognizes (Chrome filled the old
// `company_website` and real leads were dropped).
const AUTOFILL_WORDS = /company|name|email|mail|phone|tel|address|website|url|org|fax|zip/i;
let honeypotField;
do {
	honeypotField = `f_${[...randomBytes(6)].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('')}`;
} while (AUTOFILL_WORDS.test(honeypotField));
replaceInFile(path.join(targetDir, 'data/config/contact.js'), [
	["name: 'CLIENT_NAME'", `name: ${jsString(clientName)}`],
	["autoResponseClosing: 'CLIENT_NAME'", `autoResponseClosing: ${jsString(clientName)}`],
	["honeypotField: 'f_starter'", `honeypotField: '${honeypotField}'`],
]);
// The dev preview (<slug>.latzwebdesign.com) is not a new source: a click from
// it after launch keeps the visitor's session and last touch (decision 0021).
// Only this client's preview host, not all of latzwebdesign.com.
const previewHost = `${slug}.latzwebdesign.com`;
const insightsPath = path.join(targetDir, 'data/config/insights.js');
const REFERRERS_STARTER = "ignoredReferrers: ['calendly.com']";
const insightsSrc = readFileSync(insightsPath, 'utf8');
const referrersSet = insightsSrc.includes(REFERRERS_STARTER);
if (referrersSet) {
	replaceInFile(insightsPath, [[REFERRERS_STARTER, `ignoredReferrers: ['calendly.com', '${previewHost}']`]]);
}

// Starter-only scripts: the client repo doesn't need them.
for (const f of ['scripts/new-client.mjs', 'scripts/bump-version.mjs']) {
	const fp = path.join(targetDir, f);
	if (existsSync(fp)) rmSync(fp);
}
ok('package.json, sanity/branding.js, data/config/contact.js, data/config/insights.js');
ok(`Spam honeypot field: ${honeypotField}`);
if (referrersSet) ok(`Ignored referrer: ${previewHost} (the dev preview)`);
else warn(`Couldn't find ignoredReferrers in data/config/insights.js. Add '${previewHost}' to it by hand.`);

// ── 3. install ─────────────────────────────────────────────────────────────

step(3, 'Installing dependencies (npm ci)');
if (skipInstall) {
	warn('Skipped (--skip-install). Run npm ci before npm run dev.');
} else {
	if (runInteractive('npm', ['ci', '--no-audit', '--no-fund'], { cwd: targetDir }) !== 0) {
		fail('npm ci failed. Fix the error above, then rerun in a fresh folder.');
	}
	ok('Installed');
}

// ── 4. Sanity ──────────────────────────────────────────────────────────────

const sanity = (sanityArgs, opts) => run('npx', ['sanity', ...sanityArgs], { cwd: targetDir, ...opts });

let projectId = '';
let viewerToken = '';
let editorToken = '';
const dataset = 'production';

if (skipSanity) {
	step(4, 'Sanity');
	warn('Skipped. The site runs on placeholder content until a project ID is in .env.local.');
} else {
	step(4, 'Provisioning Sanity');

	// Login
	const loggedIn = spawnCmd('npx', ['sanity', 'whoami'], { cwd: targetDir, stdio: 'ignore' }).status === 0;
	if (!loggedIn) {
		warn('Not logged in to Sanity. Opening login...');
		if (runInteractive('npx', ['sanity', 'login'], { cwd: targetDir }) !== 0) fail('Sanity login failed.');
	}
	ok('Logged in to Sanity');

	// Organization: one per client, so the client owns it.
	let orgId = existingOrg;
	if (orgId) {
		ok(`Using existing organization ${orgId}`);
	} else {
		const out = sanity(['organizations', 'create', '--name', clientName]);
		orgId = out.match(/ID:\s+(\S+)/)?.[1];
		if (!orgId) fail(`Couldn't read the new organization ID from:\n${out}`);
		ok(`Organization created: ${clientName} (${orgId})`);
	}

	// Project + public production dataset
	const project = parseJsonOutput(
		sanity([
			'projects', 'create', clientName,
			'--organization', orgId,
			'--dataset', dataset,
			'--dataset-visibility', 'public',
			'--yes', '--json',
		]),
		'the project ID',
	);
	projectId = project.projectId || project.id;
	if (!projectId) fail(`Project created but no ID found in: ${JSON.stringify(project)}`);
	ok(`Project created: ${projectId} (dataset: ${dataset})`);

	// Sanity adds http://localhost:3333 (the standalone Studio's port) to every new
	// project. This Studio is embedded at localhost:3000/latz-studio, so the
	// origin is never used: delete it right away. With the origin given, the
	// CLI doesn't prompt.
	const corsDelete = spawnCmd('npx', ['sanity', 'cors', 'delete', 'http://localhost:3333', '--project', projectId], {
		cwd: targetDir,
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'pipe'],
	});
	if (corsDelete.status === 0) {
		ok('CORS: removed http://localhost:3333 (Sanity default, not used by the embedded Studio)');
	} else if (/not found/i.test(`${corsDelete.stdout || ''}${corsDelete.stderr || ''}`)) {
		ok('CORS: http://localhost:3333 was not there (nothing to remove)');
	} else {
		warn("CORS: couldn't remove http://localhost:3333. Delete it in sanity.io/manage → API → CORS origins.");
	}

	// CORS: the embedded Studio needs credentials allowed on every origin it runs on.
	// Apex and www are harmless before launch; the preview origin is removed at
	// launch (runbook B3, decision 0021).
	const origins = ['http://localhost:3000'];
	if (domain) origins.push(`https://${domain}`, `https://www.${domain}`);
	origins.push(`https://${previewHost}`);
	for (const origin of origins) {
		try {
			sanity(['cors', 'add', origin, '--credentials', '--project', projectId, '--yes']);
			ok(`CORS: ${origin}`);
		} catch {
			warn(`CORS: couldn't add ${origin}. Add it in sanity.io/manage → API → CORS origins.`);
		}
	}

	// API tokens (shown once, written straight into .env.local)
	const createToken = (label, role) =>
		parseJsonOutput(
			sanity(['tokens', 'create', label, '--project', projectId, '--role', role, '--yes', '--json']),
			`the ${role} token`,
		).token;

	viewerToken = createToken('Website: draft mode (viewer)', 'viewer');
	ok('Viewer token created (SANITY_VIEWER_TOKEN)');
	editorToken = createToken('Website: contact form (editor)', 'editor');
	ok('Editor token created (SANITY_API_TOKEN)');
}

// ── 5. .env.local ──────────────────────────────────────────────────────────

step(5, 'Writing .env.local');

const env = readFileSync(path.join(targetDir, '.env.example'), 'utf8')
	.replace(/^NEXT_PUBLIC_SANITY_PROJECT_ID=.*$/m, `NEXT_PUBLIC_SANITY_PROJECT_ID=${projectId}`)
	.replace(/^NEXT_PUBLIC_SANITY_DATASET=.*$/m, `NEXT_PUBLIC_SANITY_DATASET=${dataset}`)
	.replace(/^SANITY_VIEWER_TOKEN=.*$/m, `SANITY_VIEWER_TOKEN=${viewerToken}`)
	.replace(/^SANITY_API_TOKEN=.*$/m, `SANITY_API_TOKEN=${editorToken}`)
	.replace(/^NEXT_PUBLIC_SITE_URL=.*$/m, `NEXT_PUBLIC_SITE_URL=${domain ? `https://www.${domain}` : ''}`)
	.replace(/^FORM_TOKEN_SECRET=.*$/m, `FORM_TOKEN_SECRET=${randomBytes(32).toString('hex')}`)
	.replace(/^CRON_SECRET=.*$/m, `CRON_SECRET=${randomBytes(32).toString('hex')}`)
	.replace(/^# \.env\.example\n/, '# .env.local (written by new-client.mjs). Never commit this file.\n');
writeFileSync(path.join(targetDir, '.env.local'), env);
ok('FORM_TOKEN_SECRET generated (contact form spam guard)');
ok('CRON_SECRET generated (monthly journey cleanup)');
ok(projectId ? 'Sanity values filled in. Add RESEND_API_KEY and CLIENT_EMAIL (next steps).' : 'Template copied, Sanity values empty.');

// ── 6. git ─────────────────────────────────────────────────────────────────

step(6, 'First commit');
run('git', ['init', '-q', '-b', 'main'], { cwd: targetDir });
run('git', ['add', '-A'], { cwd: targetDir });
run(
	'git',
	['commit', '-q', '-m', `Initial commit from latz-starter v${starterVersion} (${starterCommit})`],
	{ cwd: targetDir },
);
ok('Committed on main (not pushed)');

// ── done ───────────────────────────────────────────────────────────────────

const rel = showPath(path.relative(process.cwd(), targetDir) || '.');
const nextSteps = [
	`Sign up a separate Resend account as ${plusAddress} (lands in your own inbox; no catch-all),\n     then in .env.local: RESEND_API_KEY = its full-access key, CLIENT_EMAIL = ${plusAddress} during the build\n     (the test sender only delivers to the account's own address). Live forms go to the client's inbox: CLIENT_EMAIL changes at launch (B3).\n     data/config/contact.js email.fromDomain stays empty until final review (npm run email-domain)`,
	'Create the GitHub repo and push:   git remote add origin <url> && git push -u origin main',
	`Import it in your Vercel Hobby account (the dev project) and copy every .env.local value into Vercel's env vars (FORM_TOKEN_SECRET and CRON_SECRET included).\n     Then set NEXT_PUBLIC_SITE_URL in Vercel to https://${previewHost} (overrides the www value; the www value comes back at launch)\n     and add ${previewHost} under Settings → Domains (wildcard DNS, no DNS step).\n     Optional Integrations: skip all three (Neon, Sanity, Resend). No DATABASE_URL during development: Neon is added at launch, in the client's Pro team`,
	'Full setup and launch steps: START-HERE.html, or docs/specs/09-client-setup-runbook.md',
];
if (!domain) nextSteps.push('No --domain given: set NEXT_PUBLIC_SITE_URL in .env.local and Vercel once the live URL is known (npm run check flags it)');
if (skipSanity) {
	// No project yet, so CORS and inviting the client don't apply.
	nextSteps.push('Sanity was skipped: the site runs on placeholder content. To connect it, create a project\n     (sanity.io/manage), put its ID in .env.local, then add CORS origins and invite the client (README)');
} else {
	if (!domain) nextSteps.push('Once the live domain is known:      npx sanity cors add https://<domain> --credentials');
	nextSteps.push(`Invite the client: sanity.io/manage → ${clientName} → Members${projectId ? `\n     https://www.sanity.io/manage/project/${projectId}/members` : ''}`);
}
// A0 comes before A1 and the proposal; the project is where it's written down.
nextSteps.push('Fill in docs/build-plan.md from the A0 plan (Standard vs Custom items; /schema reads it)');
const warningsBlock = starterWarnings.length
	? `\n${starterWarnings.map((w) => `  ${c.yellow('!')} ${w}`).join('\n')}\n`
	: '';
console.log(`${warningsBlock}
${c.green(c.bold('Done.'))} Next steps:

  cd ${rel}
  npm run dev                      → http://localhost:3000
${skipSanity ? '' : '                                   → http://localhost:3000/latz-studio\n'}
${nextSteps.map((s, i) => `  ${i + 1}. ${s}`).join('\n')}
`);
