// app/(site)/not-found.js
// 404 for notFound() inside a site page (a dynamic route's unknown slug).
// Renders inside app/(site)/layout.js, which already has the SiteShell, so no
// shell here: the root app/not-found.js brings its own and would show the nav
// and footer twice. Unmatched URLs (/xyz) still use the root one.
import NotFoundContent from '@/components/layout/NotFoundContent';

export default function SiteNotFound() {
	return <NotFoundContent />;
}
