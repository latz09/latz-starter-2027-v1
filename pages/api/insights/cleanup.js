// pages/api/insights/cleanup.js
// Journey retention (Client Insights, decision 0018): deletes visits older
// than 13 months, events first, then their sessions. Run monthly by the cron
// in vercel.json; the privacy policy promises this.
//
// Vercel calls it with `Authorization: Bearer <CRON_SECRET>`. Anything else,
// or no CRON_SECRET on the site, gets 401. No DATABASE_URL = nothing to do.
// Never throws: problems log one [insights] line.
// Env: CRON_SECRET (any long random string, set in Vercel), DATABASE_URL.

import { timingSafeEqual } from 'node:crypto';
import { getSql, logInsights } from '@/utils/insights/db';

const RETENTION = '13 months';

const authorized = (req) => {
	const secret = process.env.CRON_SECRET;
	if (!secret) return false;
	const expected = Buffer.from(`Bearer ${secret}`);
	const given = Buffer.from(String(req.headers.authorization || ''));
	return given.length === expected.length && timingSafeEqual(given, expected);
};

export default async function handler(req, res) {
	if (req.method !== 'GET') {
		res.setHeader('Allow', ['GET']);
		res.status(405).end();
		return;
	}
	if (!authorized(req)) return res.status(401).json({ ok: false });

	const sql = getSql();
	if (!sql) return res.status(200).json({ ok: true, skipped: 'no DATABASE_URL' });

	try {
		const [events, sessions] = await sql.transaction([
			sql`
				WITH gone AS (
					DELETE FROM events
					WHERE session_id IN (SELECT id FROM sessions WHERE started_at < now() - ${RETENTION}::interval)
					RETURNING 1
				)
				SELECT count(*)::int AS n FROM gone
			`,
			sql`
				WITH gone AS (
					DELETE FROM sessions WHERE started_at < now() - ${RETENTION}::interval
					RETURNING 1
				)
				SELECT count(*)::int AS n FROM gone
			`,
		]);
		const deleted = { events: events[0]?.n ?? 0, sessions: sessions[0]?.n ?? 0 };
		logInsights('cleanup done', deleted);
		return res.status(200).json({ ok: true, deleted });
	} catch (error) {
		logInsights('cleanup failed', { error: error?.message?.slice(0, 200) });
		return res.status(200).json({ ok: false });
	}
}
