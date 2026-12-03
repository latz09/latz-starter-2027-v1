// utils/insights/db.js
// Server-only. The journey store: this client's own Neon Postgres, added from
// the Vercel Marketplace, which sets DATABASE_URL (decision 0018). Tables come
// from `npm run insights-db`.
//
// Everything here is optional: no DATABASE_URL = every call is a no-op, and a
// sleeping, over-quota or broken database only logs one [insights] line. The
// site and the contact form never wait on or fail because of it.

import { neon } from '@neondatabase/serverless';

let sql;

// Neon's HTTP query function, or null when the site has no journey store.
export const getSql = () => {
	if (!process.env.DATABASE_URL) return null;
	if (!sql) sql = neon(process.env.DATABASE_URL);
	return sql;
};

// One line per problem, searchable in the Vercel logs as [insights]. Never
// logs IPs, user agents or event contents.
export const logInsights = (message, extra = {}) =>
	console.warn('[insights]', JSON.stringify({ message, ...extra }));

// Marks a visit as converted when its lead is saved. An upsert: the form's
// last journey batch and this call land at about the same time, so the
// session row may not exist yet. Then it's created with converted = true and
// the batch fills in source, medium and device later (COALESCE in collect.js).
export const markConverted = async (sessionId) => {
	const db = getSql();
	if (!db || !sessionId) return;
	try {
		await db`
			INSERT INTO sessions (id, started_at, converted)
			VALUES (${sessionId}, now(), true)
			ON CONFLICT (id) DO UPDATE SET converted = true
		`;
	} catch (error) {
		logInsights('markConverted failed', { error: error?.message?.slice(0, 200) });
	}
};
