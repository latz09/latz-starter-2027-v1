// components/lib/Logo.js
// The site logo, linked home. `variant` picks the file; every slot points at a
// starter placeholder until the client's logo files replace them.
// `footer` is its own slot so a footer logo that differs from the navbar's
// (stacked, one colour, a mark only) is a file swap, not a code change.
// Alt: pass `siteName` (Studio → SEO Settings) and it reads "<siteName> home";
// an explicit `alt` still wins.

import Image from 'next/image';
import Link from 'next/link';
import DefaultLogo from '@/public/images/logos/business-name.png';
import WhiteLogo from '@/public/images/logos/business-name-white.png';
// import VerticalLogo from '@/public/images/logos/business-name-vertical.svg';
// import StackedLogo from '@/public/images/logos/business-name-stacked.svg';

const logos = {
	default: DefaultLogo,
	white: WhiteLogo,
	// Footer slot: points at the default file. When the design has its own footer
	// logo, add public/images/logos/business-name-footer.png and import it here.
	footer: DefaultLogo,
	// vertical: VerticalLogo,
	// stacked: StackedLogo,
};

const Logo = ({ className, url, variant = 'default', siteName, alt, width = 200, height = 200 }) => {
	const LogoAsset = logos[variant] || logos.default;
	const isSvgComponent = typeof LogoAsset === 'function';
	const altText = alt || (siteName ? `${siteName} home` : 'Home');

	return (
		<Link href={url || '/'} className='z-[9999] block h-auto'>
			{isSvgComponent ? (
				<LogoAsset className={className} role='img' aria-label={altText} />
			) : (
				<Image
					src={LogoAsset}
					alt={altText}
					className={className}
					width={width}
					height={height}
				/>
			)}
		</Link>
	);
};

export default Logo;
