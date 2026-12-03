// utils/insights/browserStore.js
// Browser side of Client Insights (decision 0018). Every read and write of
// browser storage goes through here, wrapped in try/catch: storage can be
// blocked (Safari private mode, strict settings) and nothing here may ever
// break a page or the contact form. No cookies.
//
//   First touch   localStorage, once, expires after 90 days
//   Last touch    sessionStorage, replaced by a visit with UTMs/click ID/external referrer
//   Session path  sessionStorage, pages viewed this visit (last 30)
//   Session ID    sessionStorage, random per tab session, never linked across visits
//   Event buffer  sessionStorage, journey events sent in batches to /api/insights/collect
//
// Browser-only: call these from effects and event handlers, never during render.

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
};

const FIRST_TOUCH_DAYS = 90;
const MAX_SESSION_PATH = 30;
const MAX_BUFFER = 100; // hard cap; oldest dropped beyond it
const SEND_EARLY_AT = 40; // keeps a batch well under the collector's 16kb limit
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

const externalReferrer = () => {
	try {
		if (!document.referrer) return null;
		const ref = new URL(document.referrer);
		if (ref.host === window.location.host) return null;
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

// Once per full page load (UTMs and the referrer don't change on client-side
// navigations, so re-reading them would wrongly replace last touch).
let touchCapturedThisLoad = false;

export const captureTouch = (path) => {
	if (touchCapturedThisLoad) return;
	touchCapturedThisLoad = true;
	const { touch, signal } = readTouch(path);

	const first = readJson('local', KEY.first);
	const firstAge = first?.capturedAt ? Date.now() - Date.parse(first.capturedAt) : Infinity;
	if (!first || !(firstAge < FIRST_TOUCH_DAYS * 24 * 60 * 60 * 1000)) {
		writeJson('local', KEY.first, touch);
	}

	if (signal || !readJson('session', KEY.last)) writeJson('session', KEY.last, touch);
};

// ── Session path ──────────────────────────────────────────────────────────────

const readSessionPath = () => {
	const list = readJson('session', KEY.path);
	return Array.isArray(list) ? list : [];
};

// The previous page in this visit, for not_found's `from`.
export const previousPath = () => readSessionPath().at(-1)?.path || null;

// Returns false when the same path was recorded less than a second ago
// (React Strict Mode runs effects twice in dev).
export const recordSessionPath = (path) => {
	const list = readSessionPath();
	const last = list.at(-1);
	if (last?.path === path && Date.now() - Date.parse(last.at) < 1000) return false;
	list.push({ path, at: new Date().toISOString() });
	writeJson('session', KEY.path, list.slice(-MAX_SESSION_PATH));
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
// header/nav or footer, else "page".
export const locationOf = (element) => {
	try {
		const explicit = element?.closest?.('[data-track-location]');
		if (explicit) return clip(explicit.getAttribute('data-track-location'));
		const section = element?.closest?.('section[id], header[id]');
		if (section) return clip(section.id);
		if (element?.closest?.('header, nav')) return 'header';
		if (element?.closest?.('footer')) return 'footer';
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
			journey: readSessionPath(),
			submittedFrom: normalizePath(window.location.pathname) || undefined,
		};
		// Under DNT/GPC no session ID is sent, so no journey row is ever made.
		if (!journeyOptedOut()) payload.sessionId = sessionId() || undefined;
		return payload;
	} catch {
		return {};
	}
};
