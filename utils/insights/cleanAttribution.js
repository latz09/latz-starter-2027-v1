// utils/insights/cleanAttribution.js
// Server-only. Cleans the attribution the contact form sends (decision 0018)
// into the fields saved on the `contactForm` document. Nothing from the browser
// is trusted: whitelisted keys only, every string capped, lists capped, paths
// checked. Bad or missing input gives {} and never blocks a submission.

import { randomUUID } from 'node:crypto';
import { normalizePath } from './paths';

const MAX_JOURNEY = 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TOUCH_TEXT = { source: 100, medium: 100, campaign: 100, term: 100, content: 100, clickId: 255 };

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const text = (value, max) => {
	if (typeof value !== 'string') return undefined;
	// Strip control characters, collapse whitespace.
	 
	const clean = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
	return clean ? clean.slice(0, max) : undefined;
};

const isoDate = (value) => {
	if (typeof value !== 'string' || value.length > 40) return undefined;
	const time = Date.parse(value);
	return Number.isFinite(time) ? new Date(time).toISOString() : undefined;
};

const url = (value) => {
	const clean = text(value, 255);
	if (!clean) return undefined;
	try {
		const parsed = new URL(clean);
		return ['http:', 'https:'].includes(parsed.protocol) ? `${parsed.origin}${parsed.pathname}`.slice(0, 255) : undefined;
	} catch {
		return undefined;
	}
};

const cleanTouch = (touch) => {
	if (!isObject(touch)) return undefined;
	const out = {};
	Object.entries(TOUCH_TEXT).forEach(([key, max]) => {
		const value = text(touch[key], max);
		if (value) out[key] = value;
	});
	const referrer = url(touch.referrer);
	if (referrer) out.referrer = referrer;
	const landingPage = normalizePath(touch.landingPage);
	if (landingPage) out.landingPage = landingPage;
	const capturedAt = isoDate(touch.capturedAt);
	if (capturedAt) out.capturedAt = capturedAt;
	if (!out.source) out.source = 'direct';
	return out;
};

const cleanJourney = (journey) => {
	if (!Array.isArray(journey)) return undefined;
	const steps = journey
		.slice(-MAX_JOURNEY)
		.map((step) => {
			if (!isObject(step)) return null;
			const path = normalizePath(step.path);
			if (!path) return null;
			const at = isoDate(step.at);
			return { _type: 'journeyStep', _key: randomUUID().slice(0, 12), path, ...(at ? { at } : {}) };
		})
		.filter(Boolean);
	return steps.length ? steps : undefined;
};

export const cleanAttribution = (input) => {
	try {
		if (!isObject(input)) return {};
		const out = {
			firstTouch: cleanTouch(input.firstTouch),
			lastTouch: cleanTouch(input.lastTouch),
			journey: cleanJourney(input.journey),
			submittedFrom: normalizePath(input.submittedFrom) || undefined,
			sessionId: typeof input.sessionId === 'string' && UUID.test(input.sessionId) ? input.sessionId.toLowerCase() : undefined,
		};
		Object.keys(out).forEach((key) => out[key] === undefined && delete out[key]);
		return out;
	} catch {
		return {};
	}
};
