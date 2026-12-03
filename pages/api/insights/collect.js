// pages/api/insights/collect.js
// Journey collector (Client Insights, decision 0018). Receives batches from
// utils/insights/browserStore.js (sendBeacon, text/plain) and writes them to
// this client's Neon Postgres: one `sessions` row per visit, one `events` row
// per page, click, form start, 404 or lead.
//
// Never trusts the browser: shape, types, lengths and paths are checked, bad
// events are dropped. Known bots and bursts are ignored. Stores no IP, no user
// agent. Always answers 204 (even when the database is asleep, over quota,
// missing or broken), so the site never notices: problems log one [insights] line.
// Env: DATABASE_URL (optional; without it batches are dropped).

import { createHash, randomBytes } from 'node:crypto';
import { getSql, logInsights } from '@/utils/insights/db';
import { isExcludedPath, normalizePath } from '@/utils/insights/paths';

// sendBeacon bodies are small; a real batch is ~40 events, well under this.
export const config = { api: { bodyParser: { sizeLimit: '16kb' } } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPES = new Set(['page', 'click', 'form_start', 'not_found', 'lead']);
const DEVICES = new Set(['mobile', 'tablet', 'desktop']);
const MAX_EVENTS = 100;
const DAY = 24 * 60 * 60 * 1000;

const BOT_UA =
	/bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|curl|wget|python|axios|node-fetch|undici|go-http|java\/|okhttp|scrapy|phantom|puppeteer|playwright|selenium/i;

// Burst guard, best effort: per server instance, keyed by a salted hash of
// the IP that lives only in memory and is never stored or logged.
const SALT = randomBytes(16).toString('hex');
const BURST_WINDOW_MS = 60 * 1000;
const BURST_MAX = 30; // batches per minute from one address
const bursts = new Map();

const isBurst = (req) => {
	const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
	if (!ip) return false;
	const key = createHash('sha256').update(SALT + ip).digest('hex');
	const now = Date.now();
	if (bursts.size > 5000) bursts.clear();
	const entry = bursts.get(key);
	if (!entry || now - entry.start > BURST_WINDOW_MS) {
		bursts.set(key, { start: now, count: 1 });
		return false;
	}
	entry.count += 1;
	return entry.count > BURST_MAX;
};

const text = (value, max) => {
	if (typeof value !== 'string') return null;
	 
	const clean = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
	return clean ? clean.slice(0, max) : null;
};

// A time from the browser: a number of ms, within the last day (+ clock skew).
const browserTime = (value, now) =>
	Number.isFinite(value) && value > now - DAY - 60 * 60 * 1000 && value < now + 10 * 60 * 1000 ? value : null;

const parseBody = (body) => {
	if (typeof body === 'string') {
		try {
			return JSON.parse(body);
		} catch {
			return null;
		}
	}
	return body && typeof body === 'object' ? body : null;
};

const cleanEvent = (event, now) => {
	if (!event || typeof event !== 'object') return null;
	if (typeof event.id !== 'string' || !UUID.test(event.id)) return null;
	if (!TYPES.has(event.type)) return null;
	const at = browserTime(event.at, now);
	if (!at) return null;
	const path = normalizePath(event.path);
	// A 404 can be any path; everything else must be a real site path.
	if (!path || (event.type !== 'not_found' && isExcludedPath(path))) return null;
	return {
		id: event.id.toLowerCase(),
		seq: Number.isInteger(event.seq) && event.seq >= 0 && event.seq < 1e6 ? event.seq : 0,
		type: event.type,
		path,
		label: text(event.label, 150),
		at,
	};
};

// Validates a batch. Returns null when it isn't a real visit from the site.
const cleanBatch = (input, now = Date.now()) => {
	const batch = parseBody(input);
	if (!batch || typeof batch.sid !== 'string' || !UUID.test(batch.sid)) return null;
	// JS-only signals: a real browser always sends its device class and viewport.
	if (!DEVICES.has(batch.device) || !Number.isInteger(batch.vw) || batch.vw < 200 || batch.vw > 10000) return null;
	if (!Array.isArray(batch.events) || batch.events.length === 0 || batch.events.length > MAX_EVENTS) return null;

	const events = batch.events.map((event) => cleanEvent(event, now)).filter(Boolean);
	if (events.length === 0) return null;
	events.sort((a, b) => a.seq - b.seq || a.at - b.at);

	const start = browserTime(batch.start, now) ?? Math.min(...events.map((e) => e.at));
	const durationMs = Number.isFinite(batch.dur) ? Math.min(Math.max(batch.dur, 0), DAY) : 0;
	const lastPage = events.filter((e) => e.type === 'page' || e.type === 'not_found').at(-1);

	return {
		sid: batch.sid.toLowerCase(),
		startedAt: new Date(start).toISOString(),
		source: text(batch.source, 100),
		medium: text(batch.medium, 100),
		device: batch.device,
		exitPath: lastPage?.path || null,
		duration: Math.round(durationMs / 1000),
		events,
	};
};

// One statement, one round trip. Events go in first (ON CONFLICT on the
// per-event UUID skips anything already stored); the session upsert then
// counts only the page and lead events that were actually new, so a batch
// delivered twice never double-counts. Merge rules:
//   started_at  earliest wins        converted  OR (never flips back to false)
//   source/medium/device  first non-null wins (fills a row markConverted made)
//   exit_path   latest batch wins    page_count  adds    duration  max
const writeBatch = (sql, b) => sql`
	WITH incoming AS (
		SELECT * FROM unnest(
			${b.events.map((e) => e.id)}::uuid[],
			${b.events.map((e) => e.seq)}::int[],
			${b.events.map((e) => e.type)}::text[],
			${b.events.map((e) => e.path)}::text[],
			${b.events.map((e) => e.label)}::text[],
			${b.events.map((e) => new Date(e.at).toISOString())}::timestamptz[]
		) AS t(event_id, seq, type, path, label, at)
	),
	inserted AS (
		INSERT INTO events (event_id, session_id, seq, type, path, label, at)
		SELECT event_id, ${b.sid}::uuid, seq, type, path, label, at FROM incoming
		ON CONFLICT (event_id) DO NOTHING
		RETURNING type
	)
	INSERT INTO sessions (id, started_at, source, medium, device, converted, exit_path, page_count, duration)
	VALUES (
		${b.sid}::uuid,
		${b.startedAt}::timestamptz,
		${b.source},
		${b.medium},
		${b.device},
		(SELECT count(*) > 0 FROM inserted WHERE type = 'lead'),
		${b.exitPath},
		(SELECT count(*)::int FROM inserted WHERE type = 'page'),
		${b.duration}
	)
	ON CONFLICT (id) DO UPDATE SET
		started_at = LEAST(sessions.started_at, EXCLUDED.started_at),
		source     = COALESCE(sessions.source, EXCLUDED.source),
		medium     = COALESCE(sessions.medium, EXCLUDED.medium),
		device     = COALESCE(sessions.device, EXCLUDED.device),
		converted  = sessions.converted OR EXCLUDED.converted,
		exit_path  = COALESCE(EXCLUDED.exit_path, sessions.exit_path),
		page_count = sessions.page_count + EXCLUDED.page_count,
		duration   = GREATEST(sessions.duration, EXCLUDED.duration)
`;

export default async function handler(req, res) {
	// Handlers return nothing: res.end() returns the response object, and Next
	// warns "API handler should not return a value" for that.
	if (req.method !== 'POST') {
		res.setHeader('Allow', ['POST']);
		res.status(405).end();
		return;
	}
	res.setHeader('Cache-Control', 'no-store');

	try {
		const ua = req.headers['user-agent'] || '';
		const batch = !ua || BOT_UA.test(ua) || isBurst(req) ? null : cleanBatch(req.body);
		const sql = batch ? getSql() : null; // null: no journey store on this site
		if (batch && sql) await writeBatch(sql, batch);
	} catch (error) {
		logInsights('collect failed', { error: error?.message?.slice(0, 200) });
	}
	res.status(204).end();
}
