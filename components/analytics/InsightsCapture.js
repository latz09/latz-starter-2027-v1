'use client';

// components/analytics/InsightsCapture.js
// Client Insights capture (decision 0018). Mounted once in SiteShell, renders
// nothing. On every page (full loads and client-side navigations):
//   - first/last touch attribution and the session path (for the lead); a new
//     campaign or 30 idle minutes starts a new visit (beginPageView)
//   - a journey `page` event, or `not_found` on either 404 (the root one passes
//     notFound; the (site) one is found by NotFoundContent's
//     data-insights-not-found marker), which still captures the landing's
//     attribution
// Plus one delegated click listener (tel:/mailto:) and one focusin listener
// (form_start), and it sends the journey batch when the page is hidden.
// All storage lives in utils/insights/browserStore.js. No cookies.

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import {
	beginPageView,
	captureTouch,
	flushJourney,
	locationOf,
	markFormStarted,
	previousPath,
	shouldRecordNotFound,
} from '@/utils/insights/browserStore';
import { isExcludedPath, normalizePath } from '@/utils/insights/paths';
import { trackInsight } from '@/utils/insights/track';

const InsightsCapture = ({ notFound = false }) => {
	const pathname = usePathname();

	// ── Page view ──
	useEffect(() => {
		const path = normalizePath(pathname);
		if (!path) return;

		// Two 404s: the root one passes notFound (unmatched URLs); notFound()
		// inside a site page renders app/(site)/not-found.js in the normal
		// shell, so read the marker NotFoundContent puts on the page.
		const isNotFound =
			notFound || !!document.querySelector('[data-insights-not-found]');
		if (isNotFound) {
			// A visit can land on a 404 (an old ad link): keep its UTMs/click ID,
			// which the next client-side navigation would drop. No page event.
			captureTouch(path);
			if (!shouldRecordNotFound(path)) return;
			const from = previousPath();
			trackInsight('not_found', { path, from }, { type: 'not_found', path, label: from });
			return;
		}
		if (isExcludedPath(path)) return;

		beginPageView(path);
	}, [pathname, notFound]);

	// ── Clicks, form starts, sending ──
	useEffect(() => {
		const onClick = (event) => {
			const link = event.target?.closest?.('a[href^="tel:"], a[href^="mailto:"]');
			if (!link) return;
			const isPhone = link.getAttribute('href').startsWith('tel:');
			const location = locationOf(link);
			trackInsight(
				isPhone ? 'phone_click' : 'email_click',
				{ location },
				{ type: 'click', label: `${isPhone ? 'phone' : 'email'} (${location})` },
			);
		};

		const onFocusIn = (event) => {
			const field = event.target;
			const form = field?.closest?.('form');
			// Skip the hidden honeypot: people never focus it.
			if (!form || field.closest('[aria-hidden="true"]') || field.tabIndex < 0) return;
			const name = (form.getAttribute('data-form') || form.getAttribute('name') || form.id || 'form').slice(0, 50);
			if (!markFormStarted(name)) return;
			const page = normalizePath(window.location.pathname);
			trackInsight('form_start', { form: name, page }, { type: 'form_start', label: name });
		};

		const onVisibility = () => {
			if (document.visibilityState === 'hidden') flushJourney();
		};

		document.addEventListener('click', onClick, true);
		document.addEventListener('focusin', onFocusIn);
		document.addEventListener('visibilitychange', onVisibility);
		window.addEventListener('pagehide', flushJourney);
		return () => {
			document.removeEventListener('click', onClick, true);
			document.removeEventListener('focusin', onFocusIn);
			document.removeEventListener('visibilitychange', onVisibility);
			window.removeEventListener('pagehide', flushJourney);
		};
	}, []);

	return null;
};

export default InsightsCapture;
