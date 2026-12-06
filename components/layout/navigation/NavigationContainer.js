import StickyNav from './StickyNav';
import { getNavLinks } from '@/data/config/getNavLinks';

// siteName comes from SiteShell's SEO Settings fetch (stega off): the logo's alt.
const NavigationContainer = async ({ siteName }) => {
	const navLinks = await getNavLinks();
	return <StickyNav navLinks={navLinks} siteName={siteName} />;
};

export default NavigationContainer;
export const revalidate = 10;