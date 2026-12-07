// app/(site)/design/layout.js
// The design-system preview: a build and client-review tool, never a public
// page. Shown on localhost and the preview host only, a 404 on the client's
// live domain (data/config/designHosts.mjs; `check -- --launch` verifies).
// Reading the host makes /design render per request; the site's pages are
// unaffected.
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { isDesignHost } from '@/data/config/designHosts.mjs';

export const metadata = {
	robots: { index: false, follow: false },
};

export default async function DesignLayout({ children }) {
	const host = (await headers()).get('host');
	if (!isDesignHost(host)) notFound();
	return children;
}
