'use client';

// sanity/components/StudioGate.js
// Renders the embedded Studio only when the browser allows site storage. The
// Studio needs localStorage; when site data is blocked for this domain the
// browser throws a SecurityError and the Studio would crash into the Next.js
// error page. This shows a plain explanation instead. The public site and the
// contact form don't need storage and keep working either way.
// Inline styles on purpose: the Studio route doesn't load globals.css or Tailwind.

import { useSyncExternalStore } from 'react';
import { NextStudio } from 'next-sanity/studio';
import config from '@/sanity.config';

let storageOk;
const canUseStorage = () => {
	if (storageOk === undefined) {
		try {
			const key = '__latz_studio_check__';
			window.localStorage.setItem(key, '1');
			window.localStorage.removeItem(key);
			void window.sessionStorage.length;
			storageOk = true;
		} catch {
			storageOk = false;
		}
	}
	return storageOk;
};

const noSubscribe = () => () => {};

const box = {
	minHeight: '100vh',
	display: 'grid',
	placeItems: 'center',
	background: '#111827',
	color: '#f9fafb',
	fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif',
	padding: '2rem',
};

function StorageBlocked() {
	return (
		<main style={box}>
			<div style={{ maxWidth: '36rem', lineHeight: 1.5 }}>
				<h1 style={{ fontSize: '1.5rem', margin: '0 0 1rem', color: '#18a1ad' }}>
					Studio needs site data allowed for this domain
				</h1>
				<p>
					Your browser is blocking site data (cookies and storage) for this website, and the
					content editor can&apos;t run without it. Allow it for this site, then reload:
				</p>
				<ul style={{ paddingLeft: '1.25rem' }}>
					<li>
						<strong>Chrome / Edge:</strong> click the icon left of the address bar → Cookies and
						site data (or Site settings) → allow.
					</li>
					<li>
						<strong>Safari:</strong> Settings → Privacy → turn off &quot;Block all cookies&quot;.
					</li>
					<li>
						<strong>Firefox:</strong> click the shield in the address bar → turn off Enhanced
						Tracking Protection for this site.
					</li>
				</ul>
				<p style={{ opacity: 0.7 }}>The public website works normally either way.</p>
			</div>
		</main>
	);
}

export default function StudioGate() {
	// Server and first client render: 'pending' (renders nothing, no hydration
	// mismatch); then the real answer.
	const state = useSyncExternalStore(
		noSubscribe,
		() => (canUseStorage() ? 'ok' : 'blocked'),
		() => 'pending',
	);
	if (state === 'pending') return null;
	if (state === 'blocked') return <StorageBlocked />;
	return <NextStudio config={config} />;
}
