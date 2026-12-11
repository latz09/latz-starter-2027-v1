// components/layout/NotFoundContent.js
// The 404 content, without the site shell. Used by both 404s:
//   app/not-found.js         unmatched URLs (/xyz): sits outside app/(site)/,
//                            so it wraps this in <SiteShell notFound> itself.
//   app/(site)/not-found.js  notFound() inside a site page (a dynamic route's
//                            unknown slug): the (site) layout already gives it
//                            the shell, so it renders only this (else nav +
//                            footer twice).
// data-insights-not-found tells InsightsCapture (mounted once, in the shell)
// to record `not_found` instead of a page view, whichever 404 rendered it.
import Link from 'next/link';
import Section from '@/components/layout/Section';
import ButtonLink from '@/components/ui/ButtonLink';
import PageContainer from '@/components/animations/PageContainer';

export default function NotFoundContent() {
	return (
		<PageContainer>
			<Section className='min-h-screen-70 grid place-items-center text-center'>
				<div className='space-y-1.5' data-insights-not-found=''>
					<span className='text-overline'>Error 404</span>
					<h1 className=''>Page not found</h1>
					<p className='text-paragraph max-w-2xl mx-auto'>
						{`The page you're looking for doesn't exist or may have been moved.`}
					</p>

					<div className='flex flex-wrap items-center justify-center gap-1 pt-1'>
						<ButtonLink
							href='/'
							variant='primary-on-light'
							event='404 - Back to Home'
						>
							Back to Home
						</ButtonLink>
						<Link
							href='/contact'
							className='text-button underline underline-offset-2'
						>
							Contact Us
						</Link>
					</div>
				</div>
			</Section>
		</PageContainer>
	);
}
