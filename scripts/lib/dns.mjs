// scripts/lib/dns.mjs
// Public-DNS check for `npm run email-domain -- --verify` (spec 16 B13).
// Node's built-in dns/promises, no dependency. Read-only: it reports what the
// public DNS answers and changes nothing. It asks Google's resolvers (8.8.8.8),
// not the machine's, so a registrar's cached view or a local resolver can't hide
// a missing record (runbook A6 DNS rule).

import { Resolver } from 'node:dns/promises';

const strip = (s) => String(s).toLowerCase().replace(/\.$/, '').trim();

// Looks up one record. Returns { found: [values], error? }. A name that isn't
// there (ENOTFOUND / ENODATA) is an empty answer, not an error.
export async function lookup(resolver, type, name) {
	try {
		if (type === 'MX') return { found: (await resolver.resolveMx(name)).map((r) => ({ value: strip(r.exchange), priority: r.priority })) };
		if (type === 'TXT') return { found: (await resolver.resolveTxt(name)).map((chunks) => ({ value: chunks.join('') })) };
		if (type === 'CNAME') return { found: (await resolver.resolveCname(name)).map((v) => ({ value: strip(v) })) };
		return { found: [], error: `unsupported record type ${type}` };
	} catch (error) {
		if (['ENOTFOUND', 'ENODATA', 'NXDOMAIN'].includes(error?.code)) return { found: [] };
		return { found: [], error: error?.code || error?.name || 'error' };
	}
}

// Does `found` (from lookup) hold the record Resend wants? TXT values compare
// without surrounding quotes or case-insensitively for the key part only; MX also
// needs the priority. The comparison is pure (testable without DNS).
export function recordMatches(want, found) {
	const type = String(want.type).toUpperCase();
	const wantValue = type === 'TXT' ? String(want.value).replace(/^"|"$/g, '').trim() : strip(want.value);
	return found.some((f) => {
		if (type === 'TXT') return f.value.trim() === wantValue;
		if (type === 'MX') return f.value === wantValue && (want.priority === undefined || want.priority === null || Number(f.priority) === Number(want.priority));
		return f.value === wantValue;
	});
}

// The full DNS report.
//   records: Resend's records [{ type, name, value, priority, record }] with
//            `fullName` already the full host name (name.client.com).
//   apex:    the client domain (SPF and DMARC live here).
// Returns { rows: [{ label, ok, detail }], ok }.
export async function checkDns({ records, apex, resolver }) {
	const dns = resolver || Object.assign(new Resolver(), {});
	if (!resolver) dns.setServers(['8.8.8.8', '8.8.4.4']);
	const rows = [];
	for (const r of records) {
		const answer = await lookup(dns, String(r.type).toUpperCase(), r.fullName);
		const ok = !answer.error && recordMatches(r, answer.found);
		rows.push({
			label: `${r.type} ${r.fullName}`,
			ok,
			detail: ok ? 'found' : answer.error ? `lookup failed (${answer.error})` : answer.found.length ? 'found, but with a different value' : 'not found',
		});
	}
	// Root SPF: the client's own sender record on the apex. Informational about
	// the apex (the mail. subdomain's SPF is among Resend's records above): the
	// apex must still answer with one v=spf1 record, or mail from the apex fails.
	const spf = await lookup(dns, 'TXT', apex);
	const spfs = spf.found.filter((f) => /^v=spf1\b/i.test(f.value));
	rows.push({
		label: `TXT ${apex} (root SPF)`,
		ok: !spf.error && spfs.length === 1,
		detail: spf.error ? `lookup failed (${spf.error})` : spfs.length === 1 ? 'one v=spf1 record' : spfs.length ? `${spfs.length} v=spf1 records (only one is allowed)` : 'no v=spf1 record',
	});
	const dmarc = await lookup(dns, 'TXT', `_dmarc.${apex}`);
	const dmarcs = dmarc.found.filter((f) => /^v=DMARC1\b/i.test(f.value));
	rows.push({
		label: `TXT _dmarc.${apex} (DMARC)`,
		ok: !dmarc.error && dmarcs.length === 1,
		detail: dmarc.error ? `lookup failed (${dmarc.error})` : dmarcs.length === 1 ? 'one v=DMARC1 record' : dmarcs.length ? `${dmarcs.length} v=DMARC1 records (only one is allowed)` : 'no v=DMARC1 record',
	});
	return { rows, ok: rows.every((x) => x.ok) };
}
