#!/usr/bin/env node
// scripts/insights-db.mjs  (npm run insights-db)
// Creates the Client Insights journey tables in this client's Neon Postgres
// (decision 0018). Safe to run again: everything is CREATE ... IF NOT EXISTS,
// nothing is dropped or changed. Reads DATABASE_URL from .env.local itself
// (Claude never reads .env files); a real environment variable wins. The URL
// is never printed.
//
//   npm run insights-db -- --dry-run   print the SQL, connect to nothing
//   npm run insights-db                create the tables (Jordan runs this)
//
// Run at launch, not during development: development happens on Jordan's
// Vercel Hobby account with no Neon and no DATABASE_URL. At launch the project
// moves to the client's Vercel Pro team (integrations don't move with a
// transfer), then Neon is added there (Storage → Create Database → Neon), which
// creates DATABASE_URL in Vercel. Copy it into .env.local by hand (Settings →
// Environment Variables → eye icon), or `npx vercel env pull .env.neon` and
// copy only that line. Never `vercel env pull` into .env.local: it overwrites it.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { c, fail, ok, step } from './lib/args.mjs';
import { parseEnv } from './lib/seed.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// One statement per entry (Neon's HTTP driver runs one statement per query).
// page_count and duration are NOT NULL DEFAULT 0: markConverted can create a
// session row before its first batch, and the batch merge adds to 0, never NULL.
// events.event_id is the per-event UUID from the browser: the only unique key,
// so two tabs sharing a copied session never drop each other's events. seq is
// for ordering only.
export const STATEMENTS = [
	`CREATE TABLE IF NOT EXISTS sessions (
	id          uuid PRIMARY KEY,
	started_at  timestamptz NOT NULL DEFAULT now(),
	source      text,
	medium      text,
	device      text,
	converted   boolean NOT NULL DEFAULT false,
	exit_path   text,
	page_count  integer NOT NULL DEFAULT 0,
	duration    integer NOT NULL DEFAULT 0
)`,
	`CREATE TABLE IF NOT EXISTS events (
	event_id    uuid PRIMARY KEY,
	session_id  uuid NOT NULL,
	seq         integer NOT NULL DEFAULT 0,
	type        text NOT NULL,
	path        text NOT NULL,
	label       text,
	at          timestamptz NOT NULL
)`,
	`CREATE INDEX IF NOT EXISTS events_session_seq_idx ON events (session_id, seq)`,
	`CREATE INDEX IF NOT EXISTS sessions_started_at_idx ON sessions (started_at)`,
];

const dryRun = process.argv.includes('--dry-run');

console.log(c.bold('\nClient Insights: journey tables') + c.dim(dryRun ? '  (dry run: nothing is sent)' : ''));

if (dryRun) {
	step(1, 'SQL that `npm run insights-db` runs:');
	console.log(`\n${STATEMENTS.map((s) => `${s};`).join('\n\n')}\n`);
	console.log(c.dim('duration is in seconds. Rows older than 13 months are deleted monthly by /api/insights/cleanup (vercel.json cron).'));
	process.exit(0);
}

const envFile = path.join(ROOT, '.env.local');
const fromFile = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')) : {};
const url = process.env.DATABASE_URL || fromFile.DATABASE_URL;
if (!url) {
	fail(
		'DATABASE_URL is not set (.env.local). That is expected during development: the journey tables are created at launch. Once the project is in the client\'s Vercel Pro team, add Neon there (Storage → Create Database → Neon; it creates DATABASE_URL), then copy DATABASE_URL into .env.local by hand (Vercel → Settings → Environment Variables → eye icon), or `npx vercel env pull .env.neon` and copy only that line. Never pull into .env.local.',
	);
}

const { neon } = await import('@neondatabase/serverless');
const sql = neon(url);

step(1, 'Creating tables (existing ones are left alone)');
try {
	for (const statement of STATEMENTS) {
		await sql.query(statement);
		ok(statement.split('\n')[0].replace(/\s*\($/, '').replace(/\s+/g, ' '));
	}
	const [{ sessions }] = await sql.query('SELECT count(*)::int AS sessions FROM sessions');
	ok(`Ready. ${sessions} session${sessions === 1 ? '' : 's'} recorded so far.`);
} catch (error) {
	fail(`Database error: ${error?.message || error}`);
}
