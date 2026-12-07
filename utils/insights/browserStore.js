// utils/insights/browserStore.js
// Browser side of Client Insights (decision 0018). Every read and write of
// browser storage goes through here, wrapped in try/catch: storage can be
// blocked (Safari private mode, strict settings) and nothing here may ever
// break a page or the contact form. No cookies.
//
//   First touch   localStorage, once, expires after 90 days
//   Last touch    sessionStorage, replaced by a visit with UTMs/click ID/external referrer
//   Session path  sessionStorage, pages viewed this visit (last 30)
//   Session ID    sessionStorage, random per visit, never linked across visits
//   Event buffer  sessionStorage, journey events sent in batches to /api/insights/collect
//
// A visit (session) ends and a new one starts in the same tab when a new
// campaign arrives (UTMs, click ID or external referrer different from the
// current last touch) or after 30 minutes without a page view.
//
// Browser-only: call these from effects and event handlers, never during render.

import { insightsConfig } from '@/data/config/insights';
import { isExcludedPath, MAX_PATH, normalizePath } from './paths';

const KEY = {
	first: 'latz_first_touch',
	last: 'latz_last_touch',
	path: 'latz_session_path',
	sid: 'latz_session_id',
	start: 'latz_session_start',
	seq: 'latz_journey_seq',
	buffer: 'latz_journey_buffer',
	forms: 'latz_forms_started',
	active: 'latz_last_active',
	notFound: 'latz_last_not_found',
};

// Everything that belongs to one visit, cleared when a new one starts.
const SESSION_KEYS = [KEY.sid, KEY.start, KEY.seq, KEY.path, KEY.buffer, KEY.forms, KEY.active, KEY.notFound];

const IDLE_MS = 30 * 60 * 1000;
const FIRST_TOUCH_DAYS = 90;
const MAX_SESSION_PATH = 30;
const MAX_BUFFER = 100; // hard cap; oldest dropped beyond it
const SEND_EARLY_AT = 25; // keeps a batch under the collector's 16kb limit even with long paths and labels
const MAX_TEXT = 100;
const COLLECT_URL = '/api/insights/collect';

// ── Safe storage ──────────────────────────────────────────────────────────────

const storage = (kind) => {
	try {
		return kind === 'local' ? window.localStorage : window.sessionStorage;
	} catch {
		return null;
	}
};

const readJson = (kind, key) => {
	try {
		const raw = storage(kind)?.getItem(key);
		return raw ? JSON.parse(raw) : null;
	} catch {
		return null;
	}
};

const writeJson = (kind, key, value) => {
	try {
		storage(kind)?.setItem(key, JSON.stringify(value));
	} catch {
		// Blocked or full: attribution is a nice-to-have, never an error.
	}
};

const clip = (value, max = MAX_TEXT) =>
	typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null;

const uuid = () => {
	try {
		return window.crypto.randomUUID();
	} catch {
		return null;
	}
};

// ── Privacy ───────────────────────────────────────────────────────────────────

// Do Not Track or Global Privacy Control: no journey events are kept or sent,
// and no session ID goes with a form. Attribution on a submitted form still works.
export const journeyOptedOut = () => {
	try {
		return (
			navigator.globalPrivacyControl === true ||
			navigator.doNotTrack === '1' ||
			window.doNotTrack === '1'
		);
	} catch {
		return false;
	}
};

// ── Attribution ───────────────────────────────────────────────────────────────

const SEARCH_ENGINES = /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|baidu|yandex)\./i;

// Set at build time by next.config.mjs (the site's own hostnames, this
// project's *.vercel.app name prefixes).
const listOf = (value) => (value || '').split(',').filter(Boolean);
const OWN_HOSTS = listOf(process.env.NEXT_PUBLIC_INSIGHTS_OWN_HOSTS);
const VERCEL_PREFIXES = listOf(process.env.NEXT_PUBLIC_INSIGHTS_VERCEL_PREFIXES);

// A referrer that is not a new source: the site itself, this project's Vercel
// URLs, localhost, and the domains in data/config/insights.js (booking and
// payment round trips). It never starts a visit or replaces the last touch.
const isIgnoredReferrer = (hostname) => {
	const host = hostname.toLowerCase().replace(/^www\./, '');
	if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return true;
	if (OWN_HOSTS.includes(host)) return true;
	if (host.endsWith('.vercel.app')) {
		const label = host.slice(0, -'.vercel.app'.length);
		if (VERCEL_PREFIXES.some((prefix) => label === prefix || label.startsWith(`${prefix}-`))) return true;
	}
	return (insightsConfig.ignoredReferrers || []).some((domain) => {
		const d = String(domain).toLowerCase().replace(/^www\./, '');
		return host === d || host.endsWith(`.${d}`);
	});
};

const externalReferrer = () => {
	try {
		if (!document.referrer) return null;
		const ref = new URL(document.referrer);
		if (ref.host === window.location.host || isIgnoredReferrer(ref.hostname)) return null;
		// Origin and path only: a referrer's query string can carry personal data.
		return `${ref.origin}${ref.pathname}`.slice(0, 255);
	} catch {
		return null;
	}
};

// Reads where this page load came from. `signal` is false for a plain direct
// visit (no UTMs, no click ID, no external referrer).
const readTouch = (landingPage) => {
	let params;
	try {
		params = new URLSearchParams(window.location.search);
	} catch {
		params = new URLSearchParams();
	}
	const gclid = clip(params.get('gclid'), 200);
	const fbclid = clip(params.get('fbclid'), 200);
	const referrer = externalReferrer();
	const utmSource = clip(params.get('utm_source'));
	const utmMedium = clip(params.get('utm_medium'));

	let source = utmSource;
	let medium = utmMedium;
	if (!source && gclid) [source, medium] = ['google', medium || 'cpc'];
	if (!source && fbclid) [source, medium] = ['facebook', medium || 'social'];
	if (!source && referrer) {
		const host = new URL(referrer).hostname.replace(/^www\./, '');
		source = host;
		medium = medium || (SEARCH_ENGINES.test(`.${host}`) ? 'organic' : 'referral');
	}

	const touch = {
		source: source || 'direct',
		medium: medium || (source ? null : 'none'),
		campaign: clip(params.get('utm_campaign')),
		term: clip(params.get('utm_term')),
		content: clip(params.get('utm_content')),
		clickId: gclid ? `gclid:${gclid}` : fbclid ? `fbclid:${fbclid}` : null,
		referrer,
		landingPage,
		capturedAt: new Date().toISOString(),
	};
	return { touch, signal: Boolean(utmSource || gclid || fbclid || referrer) };
};

// What makes two touches the same campaign (capturedAt and landingPage don't).
const touchKey = (touch) =>
	['source', 'medium', 'campaign', 'term', 'content', 'clickId', 'referrer'].map((k) => touch?.[k] ?? '').join('|');

// ── Visits (sessions) ─────────────────────────────────────────────────────────

const hasSession = () => {
	try {
		const store = storage('session');
		return Boolean(store?.getItem(KEY.sid) || store?.getItem(KEY.path));
	} catch {
		return false;
	}
};

// Ends the current visit in this tab: sends what it has (under its own ID and
// source), then clears it so the next event starts a new visit with a new ID.
const startNewSession = () => {
	flushJourney();
	try {
		const store = storage('session');
		SESSION_KEYS.forEach((key) => store?.removeItem(key));
	} catch {
		// Blocked storage: there was no session to end.
	}
};

const markActive = () => {
	try {
		storage('session')?.setItem(KEY.active, String(Date.now()));
	} catch {
		// ignore
	}
};

const idleTooLong = () => {
	try {
		const last = Number(storage('session')?.getItem(KEY.active));
		return Boolean(last) && Date.now() - last > IDLE_MS;
	} catch {
		return false;
	}
};

// Once per full page load (UTMs and the referrer don't change on client-side
// navigations, so re-reading them would wrongly replace last touch).
let touchCapturedThisLoad = false;

// Exported for the 404 page (InsightsCapture): a visit that lands on a 404
// still keeps its UTMs/click ID, which a client-side navigation would drop.
export const captureTouch = (path) => {
	if (touchCapturedThisLoad) return;
	touchCapturedThisLoad = true;
	const { touch, signal } = readTouch(path);

	const first = readJson('local', KEY.first);
	const firstAge = first?.capturedAt ? Date.now() - Date.parse(first.capturedAt) : Infinity;
	if (!first || !(firstAge < FIRST_TOUCH_DAYS * 24 * 60 * 60 * 1000)) {
		writeJson('local', KEY.first, touch);
	}

	const last = readJson('session', KEY.last);
	// A new campaign in an open tab is a new visit. A reload keeps the same
	// UTMs and referrer, so it never splits one.
	if (signal && last && hasSession() && touchKey(touch) !== touchKey(last)) startNewSession();
	if (signal || !last) writeJson('session', KEY.last, touch);
};

// ── Session path ──────────────────────────────────────────────────────────────

const readSessionPath = () => {
	const list = readJson('session', KEY.path);
	return Array.isArray(list) ? list : [];
};

// The previous page in this visit, for not_found's `from`.
export const previousPath = () => readSessionPath().at(-1)?.path || null;

// Returns false when this path is already the last one recorded in this
// visit: a remount, React Strict Mode, a reload or a click on the page you're
// on is not a new page view. Any other page in between records it again.
const recordSessionPath = (path) => {
	const list = readSessionPath();
	if (list.at(-1)?.path === path) return false;
	list.push({ path, at: new Date().toISOString() });
	writeJson('session', KEY.path, list.slice(-MAX_SESSION_PATH));
	return true;
};

// Every page view, in this order: where the visit came from (may start a new
// visit), a new visit after 30 idle minutes, then the page itself.
export const beginPageView = (path) => {
	captureTouch(path);
	if (idleTooLong() && hasSession()) startNewSession();
	markActive();
	try {
		storage('session')?.removeItem(KEY.notFound);
	} catch {
		// ignore
	}
	if (recordSessionPath(path)) pushJourneyEvent('page', { path });
};

// True the first time this 404 path is hit since the last real page view, so
// a remount or reload of the same 404 isn't counted twice.
export const shouldRecordNotFound = (path) => {
	try {
		const store = storage('session');
		if (store?.getItem(KEY.notFound) === path) return false;
		store?.setItem(KEY.notFound, path);
	} catch {
		// Blocked storage: count it.
	}
	return true;
};

// ── Session ID ────────────────────────────────────────────────────────────────

const sessionId = () => {
	try {
		const store = storage('session');
		let id = store?.getItem(KEY.sid);
		if (!id) {
			id = uuid();
			if (!id) return null;
			store?.setItem(KEY.sid, id);
			store?.setItem(KEY.start, String(Date.now()));
		}
		return id;
	} catch {
		return null;
	}
};

const sessionStart = () => {
	try {
		return Number(storage('session')?.getItem(KEY.start)) || Date.now();
	} catch {
		return Date.now();
	}
};

const nextSeq = () => {
	try {
		const store = storage('session');
		const seq = (Number(store?.getItem(KEY.seq)) || 0) + 1;
		store?.setItem(KEY.seq, String(seq));
		return seq;
	} catch {
		return 0;
	}
};

// ── Journey buffer ────────────────────────────────────────────────────────────

const deviceClass = () => {
	try {
		const width = window.innerWidth;
		if (width < 768) return 'mobile';
		if (width < 1024) return 'tablet';
		return 'desktop';
	} catch {
		return null;
	}
};

// Adds one journey event: type is page | click | form_start | not_found | lead.
// Every event carries its own UUID, so two tabs that share a copied session
// ("Duplicate tab") can never overwrite each other's events.
export const pushJourneyEvent = (type, { path, label } = {}) => {
	if (journeyOptedOut()) return;
	const id = uuid();
	if (!id || !sessionId()) return;
	const cleanPath = normalizePath(path ?? window.location.pathname);
	if (!cleanPath || (type !== 'not_found' && isExcludedPath(cleanPath))) return;

	const buffer = readJson('session', KEY.buffer);
	const events = Array.isArray(buffer) ? buffer : [];
	events.push({
		id,
		seq: nextSeq(),
		type,
		path: cleanPath.slice(0, MAX_PATH),
		label: clip(label, 150),
		at: Date.now(),
	});
	writeJson('session', KEY.buffer, events.slice(-MAX_BUFFER));
	if (events.length >= SEND_EARLY_AT) flushJourney();
};

// Sends the buffer in one request and clears it. Called when the page is
// hidden, on pagehide, on form submit, and when the buffer fills up.
export const flushJourney = () => {
	try {
		if (journeyOptedOut()) return;
		const events = readJson('session', KEY.buffer);
		if (!Array.isArray(events) || events.length === 0) return;
		const sid = sessionId();
		if (!sid) return;

		const last = readJson('session', KEY.last);
		const start = sessionStart();
		const body = JSON.stringify({
			sid,
			start,
			dur: Math.max(0, Date.now() - start),
			device: deviceClass(),
			vw: window.innerWidth,
			source: last?.source || null,
			medium: last?.medium || null,
			events,
		});

		// Cleared first: a batch is fire-and-forget, never sent twice on purpose.
		writeJson('session', KEY.buffer, []);
		const blob = new Blob([body], { type: 'text/plain' });
		const queued = typeof navigator.sendBeacon === 'function' && navigator.sendBeacon(COLLECT_URL, blob);
		if (!queued) {
			fetch(COLLECT_URL, {
				method: 'POST',
				body,
				headers: { 'Content-Type': 'text/plain' },
				keepalive: true,
			}).catch(() => {});
		}
	} catch {
		// The collector is optional; the page never notices.
	}
};

// ── form_start ────────────────────────────────────────────────────────────────

// True the first time a form is started in this visit, false after that.
export const markFormStarted = (formName) => {
	const started = readJson('session', KEY.forms);
	const list = Array.isArray(started) ? started : [];
	if (list.includes(formName)) return false;
	list.push(formName);
	writeJson('session', KEY.forms, list);
	return true;
};

// ── Click location ────────────────────────────────────────────────────────────

// Where on the page a click happened: an explicit data-track-location, else the
// nearest section or header with an id (<Section id="...">), else the site
// footer or header/nav, else "page". Footer first: a <nav> inside the footer
// is still the footer.
export const locationOf = (element) => {
	try {
		const explicit = element?.closest?.('[data-track-location]');
		if (explicit) return clip(explicit.getAttribute('data-track-location'));
		const section = element?.closest?.('section[id], header[id]');
		if (section) return clip(section.id);
		if (element?.closest?.('footer')) return 'footer';
		if (element?.closest?.('header, nav')) return 'header';
	} catch {
		// fall through
	}
	return 'page';
};

// ── Form payload ──────────────────────────────────────────────────────────────

// What the contact form sends with a submission. Missing pieces are left out;
// the API cleans everything again and never trusts it.
export const getAttributionPayload = () => {
	try {
		const payload = {
			firstTouch: readJson('local', KEY.first) || undefined,
			lastTouch: readJson('session', KEY.last) || undefined,
			submittedFrom: normalizePath(window.location.pathname) || undefined,
		};
		// Under DNT/GPC neither the pages viewed nor a session ID go with the
		// form (as the privacy policy says): no journey on the lead, no journey row.
		if (!journeyOptedOut()) {
			payload.journey = readSessionPath();
			payload.sessionId = sessionId() || undefined;
		}
		return payload;
	} catch {
		return {};
	}
};
