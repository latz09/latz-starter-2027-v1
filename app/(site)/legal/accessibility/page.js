import PageContainer from '@/components/animations/PageContainer';
import Section from '@/components/layout/Section';
import PhoneButton from '@/components/ui/PhoneButton';
import { fetchSeoSettings } from '@/utils/cms/fetchSeoSettings';
import { buildPageMetadata as BPM } from '@/utils/seo/buildPageMetadata';

export async function generateMetadata() {
	return BPM({ slug: '/legal/accessibility', title: 'Accessibility Statement' });
}

// The starter's default statement. It claims only that the site aims to
// conform to WCAG 2.2 AA: never "conforms", "compliant" or "certified" without
// an audit. /legal tailors it per client (third-party embeds, PDFs, known
// issues). `npm run check` blocks while this page is still a stub.
const H2 = 'text-subheading font-semibold';
const P = 'text-paragraph mt-0.75';
const UL = 'text-paragraph mt-0.75 list-disc pl-1.5 space-y-0.5';

export default async function Accessibility() {
	const seo = await fetchSeoSettings();
	const businessName = seo?.siteName ?? 'Company Name';
	const contactEmail = seo?.email ?? 'client@email.com';
	const phone = seo?.phone?.trim();
	const link = 'font-semibold underline hover:opacity-80';
	return (
		<PageContainer>
			<Section className='flex justify-center'>
				<article className='max-w-4xl w-full'>
					<header className='mb-2'>
						<h1>Accessibility Statement</h1>
						<p className={P}>
							{`${businessName} wants everyone to be able to use this website, including people who use a screen reader, keyboard, magnification or other assistive technology.`}
						</p>
					</header>

					<div className='space-y-2'>
						<section>
							<h2 className={H2}>Our goal</h2>
							<p className={P}>
								This site aims to conform to the Web Content Accessibility Guidelines
								(WCAG) 2.2, level AA. These guidelines explain how to make web content
								easier to use for people with disabilities.
							</p>
						</section>

						<section>
							<h2 className={H2}>What we do</h2>
							<ul className={UL}>
								<li>Structure each page with headings and landmarks.</li>
								<li>Describe meaningful images with alternative text.</li>
								<li>
									Make links, buttons and the contact form usable with a keyboard,
									with a visible focus outline.
								</li>
								<li>Label every form field.</li>
								<li>Choose text and background colors with readable contrast.</li>
							</ul>
						</section>

						<section>
							<h2 className={H2}>Known limitations</h2>
							<p className={P}>
								Some content may not yet meet every guideline, for example older
								documents or content provided by other companies. We review the site
								and fix problems as we find them.
							</p>
						</section>

						<section>
							<h2 className={H2}>Tell us about a problem</h2>
							<p className={P}>
								If something on this site is hard to use, or you need information in
								a different format, please let us know. Tell us the page and what
								happened, and we will do our best to help.
							</p>
							<ul className={UL}>
								<li>
									Email:{' '}
									<a href={`mailto:${contactEmail}`} className={link}>
										{contactEmail}
									</a>
								</li>
								{phone && (
									<li>
										Phone:{' '}
										<PhoneButton unstyled location='accessibility' className={link} />
									</li>
								)}
							</ul>
						</section>
					</div>
				</article>
			</Section>
		</PageContainer>
	);
}
