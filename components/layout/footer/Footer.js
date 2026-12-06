import Logo from '../../lib/Logo';
import { fetchSeoSettings } from '@/utils/cms/fetchSeoSettings';
import Link from 'next/link';
import { getNavLinks } from '@/data/config/getNavLinks';
import FooterBottomBar from './FooterBottomBar';
import Section from '@/components/layout/Section';

// tel: needs digits (and a leading +) only.
const telHref = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`;

const Footer = async ({ businessName }) => {
	const navLinks = await getNavLinks();
	// fetchSeoSettings, not fc: phone/email end up in tel:/mailto: links, which
	// stega characters (added in draft mode) would break. Both come from
	// Studio → SEO Settings and render only when set there.
	const seo = await fetchSeoSettings();
	const { phone, email, siteName } = seo ? seo : {};

	return (
		<footer>
			<Section
				as='div'
				py='pt-12 pb-2'
				bg=''
				className='flex flex-col md:flex-row  items-center gap-2 md:gap-0  md:items-end justify-between'
			>
				<Logo className='w-10' variant='footer' siteName={siteName} />

				<div className='flex flex-col items-center md:items-end gap-1'>
					<nav className='flex flex-wrap items-center justify-center gap-2'>
						{navLinks.map((link, index) => (
							<Link key={index} href={link.url} className='text-button'>
								{link.label}
							</Link>
						))}
					</nav>

					{(phone || email) && (
						<div
							data-track-location='footer'
							className='flex flex-wrap items-center justify-center gap-1.5 text-caption'
						>
							{phone && <a href={telHref(phone)}>{phone}</a>}
							{email && <a href={`mailto:${email}`}>{email}</a>}
						</div>
					)}
				</div>
			</Section>

			<FooterBottomBar businessName={siteName} />
		</footer>
	);
};

export default Footer;
export const revalidate = 10;
