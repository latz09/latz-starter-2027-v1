import PageContainer from '@/components/animations/PageContainer';
import Section from '@/components/layout/Section';
import { fetchSeoSettings } from '@/utils/cms/fetchSeoSettings';
import { buildPageMetadata as BPM } from '@/utils/seo/buildPageMetadata';

export async function generateMetadata() {
	return BPM({ slug: '/legal/privacy-policy', title: 'Privacy Policy' });
}

// The starter's default policy, correct for a plain starter site: a contact
// form, Sanity content, Vercel hosting and analytics, Resend email and the
// Client Insights journey store in Neon. Anything the client's site adds
// (payments, newsletters, booking, embeds) needs a sentence here: /legal
// tailors it. Set effectiveDate when the client's policy is reviewed
// (`npm run check` warns while it is the starter's).
const effectiveDate = 'December 3, 2026';
const businessLocation = 'the United States'; // e.g. "the United States", "Wisconsin"

// Only classes the theme always defines (scripts/theme.mjs STARTER_CLASSES):
// h2 takes the subheading size so twelve section headings don't each render
// at the full h2 size.
const H2 = 'text-subheading font-semibold';
const P = 'text-paragraph mt-0.75';
const UL = 'text-paragraph mt-0.75 list-disc pl-1.5 space-y-0.5';

export default async function PrivacyPolicy() {
	const seo = await fetchSeoSettings();
	const businessName = seo?.siteName ?? 'Company Name';
	const contactEmail = seo?.email ?? 'client@email.com';
	const emailLink = (
		<a href={`mailto:${contactEmail}`} className='font-semibold underline hover:opacity-80'>
			{contactEmail}
		</a>
	);
	return (
		<PageContainer>
			<Section className='flex justify-center'>
				<article className='max-w-4xl w-full'>
					<header className='mb-2'>
						<h1>Privacy Policy</h1>
						<p className='text-caption mt-1 opacity-70'>
							Effective date: {effectiveDate}
						</p>
						<p className={P}>
							{`This Privacy Policy explains how ${businessName} ("we," "us," or "our") collects, uses and shares information when you visit this website or contact us through it.`}
						</p>
					</header>

					<div className='space-y-2'>
						<section>
							<h2 className={H2}>1. Information we collect</h2>
							<ul className={UL}>
								<li>
									<strong>What you send us.</strong> When you use our contact form,
									the name, email address, phone number and message you enter.
								</li>
								<li>
									<strong>Where an inquiry came from.</strong> With a contact form
									message we save how you found us (for example a search engine,
									another website, or an ad or email campaign link) and the pages you
									viewed during that visit.
								</li>
								<li>
									<strong>Visit information.</strong> Pages viewed, buttons and links
									clicked, the site or campaign link that brought you here, and the
									date and time, collected without cookies (see section&nbsp;3).
								</li>
							</ul>
						</section>

						<section>
							<h2 className={H2}>2. How we use information</h2>
							<ul className={UL}>
								<li>To answer your inquiry and provide the services you ask about.</li>
								<li>To understand which pages and links help visitors, and improve the site.</li>
								<li>To keep the site and contact form secure and free of spam.</li>
								<li>To comply with legal obligations.</li>
							</ul>
							<p className={P}>
								We do not use your information for advertising, and we do not add
								you to a mailing list.
							</p>
						</section>

						<section>
							<h2 className={H2}>3. Analytics and browser storage</h2>
							<p className={P}>
								This site uses no cookies for analytics, no advertising pixels and no
								third-party tracking scripts.
							</p>
							<ul className={UL}>
								<li>
									<strong>Vercel Web Analytics.</strong> Our hosting provider counts
									visits, pages viewed and actions such as button clicks without
									cookies and without identifying you.
								</li>
								<li>
									<strong>Campaign and referrer information.</strong> Your browser
									stores how you first found us (in local storage, for up to 90 days)
									and how this visit started (until you close the tab). It leaves your
									browser only if you send our contact form, where it is saved with
									your inquiry.
								</li>
								<li>
									<strong>Pages and clicks within a visit.</strong> We record the
									pages you view and buttons you click during one visit, under a random
									ID that lasts only until you close the tab. It is not a cookie, is
									not linked to your other visits, and we do not store your IP address
									or browser details with it.
								</li>
								<li>
									<strong>Do Not Track and Global Privacy Control.</strong> If your
									browser sends either signal, we do not record pages and clicks
									within your visit.
								</li>
							</ul>
							<p className={P}>
								You can clear or block browser storage in your browser settings; the
								site, including the contact form, keeps working.
							</p>
						</section>

						<section>
							<h2 className={H2}>4. Who we share it with</h2>
							<p className={P}>
								We do not sell or rent personal information. We share it only with
								the service providers that run this site for us, each for its own
								part:
							</p>
							<ul className={UL}>
								<li>
									<strong>Vercel</strong> hosts the site and provides Web Analytics.
								</li>
								<li>
									<strong>Sanity</strong> stores the site&rsquo;s content and the
									contact form messages, and serves the site&rsquo;s images from its
									image network.
								</li>
								<li>
									<strong>Resend</strong> delivers the email that tells us about a new
									contact form message.
								</li>
								<li>
									<strong>Neon</strong> stores the records of pages and clicks within
									a visit.
								</li>
							</ul>
							<p className={P}>
								We may also disclose information when the law requires it, or to a
								successor if our business is sold or merged.
							</p>
						</section>

						<section>
							<h2 className={H2}>5. How long we keep it</h2>
							<p className={P}>
								We keep contact form messages for as long as we need them to answer
								you and keep a record of our work with you, unless the law requires
								longer. Records of pages and clicks within a visit are deleted
								automatically after 13 months.
							</p>
						</section>

						<section>
							<h2 className={H2}>6. Legal bases (EEA and UK visitors)</h2>
							<p className={P}>
								We use your information to take steps you ask for, such as answering
								an inquiry; for our legitimate interest in running, securing and
								improving the site, where your rights do not override it; and to
								meet legal obligations.
							</p>
						</section>

						<section>
							<h2 className={H2}>7. International transfers</h2>
							<p className={P}>
								We are based in {businessLocation}, and our service providers may
								process information in other countries. Where the law requires it,
								they rely on approved safeguards such as Standard Contractual
								Clauses.
							</p>
						</section>

						<section>
							<h2 className={H2}>8. Your rights</h2>
							<p className={P}>Depending on where you live, you may have the right to:</p>
							<ul className={UL}>
								<li>Access, correct or delete your personal information.</li>
								<li>Object to or restrict certain uses of it.</li>
								<li>Receive a copy of it in a portable format.</li>
								<li>Complain to your local data protection authority.</li>
							</ul>
							<p className={P}>
								To use any of these rights, email us at {emailLink}.
							</p>
						</section>

						<section>
							<h2 className={H2}>9. Children</h2>
							<p className={P}>
								This site is not directed to children under 13, and we do not
								knowingly collect their information. If you believe a child has sent
								us information, contact us and we will delete it.
							</p>
						</section>

						<section>
							<h2 className={H2}>10. Security</h2>
							<p className={P}>
								We use reasonable technical and organizational measures to protect
								your information, but no method of sending or storing data over the
								internet is completely secure.
							</p>
						</section>

						<section>
							<h2 className={H2}>11. Changes to this policy</h2>
							<p className={P}>
								We may update this policy. Changes are posted on this page with a
								new effective date.
							</p>
						</section>

						<section>
							<h2 className={H2}>12. Contact us</h2>
							<p className={P}>
								Questions about this policy? Email us at {emailLink}.
							</p>
						</section>
					</div>
				</article>
			</Section>
		</PageContainer>
	);
}
