import PageContainer from '@/components/animations/PageContainer';
import Section from '@/components/layout/Section';
import { buildPageMetadata as BPM } from '@/utils/seo/buildPageMetadata';

export async function generateMetadata() {
	return BPM({ slug: '/legal/accessibility', title: 'Accessibility Statement' });
}

const Accessibility = () => {
	return <PageContainer className=''>
        <Section>accessibility</Section>
    </PageContainer>;
};

export default Accessibility;
