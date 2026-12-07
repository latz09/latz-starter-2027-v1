// app/not-found.js
// Root 404, for URLs that match no route (/xyz). Sits outside app/(site)/, so
// it pulls in globals.css and wraps itself in SiteShell to keep the nav and
// footer. notFound() inside a site page renders app/(site)/not-found.js
// instead (the (site) layout already has the shell). Content shared:
// components/layout/NotFoundContent.js.
import '@/app/globals.css';
import SiteShell from '@/components/layout/SiteShell';
import NotFoundContent from '@/components/layout/NotFoundContent';

export default function NotFound() {
	return (
		<SiteShell notFound>
			<NotFoundContent />
		</SiteShell>
	);
}
