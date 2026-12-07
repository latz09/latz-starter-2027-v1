import Link from 'next/link';
import DesignSystemHero from '@/components/design/DesignSystemHero';
import DesignSystemPreview from '@/components/design/DesignSystemPreview';

// Set by next.config.mjs while app/(site)/design/checklist/page.js exists.
const hasChecklist = process.env.DESIGN_HAS_CHECKLIST === '1';

const DesignAndDevelopment = () => {
	return (
		<div className='min-h-screen'>
			<DesignSystemHero />
			<DesignSystemPreview />
			{hasChecklist && (
				<div className='section-x-padding py-2 flex flex-wrap gap-1.5 text-button'>
					<Link href='/design/checklist' className='underline hover:text-primary'>
						Project setup checklist →
					</Link>
				</div>
			)}
		</div>
	);
};

export default DesignAndDevelopment;