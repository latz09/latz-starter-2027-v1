// app/(site)/design/checklist/ProjectChecklist.js
// Lives beside its page so removing the checklist folder at launch removes both.
// Only the per-project items START-HERE.html doesn't cover. The full flow
// (theme, schema, seed, sections, settings, launch) is START-HERE, served in
// dev at /start-here. Update this list if the template's config surface changes.

const CHECKLIST = [
	{
		task: 'Set nav height and hero spacing for this design (by hand: Claude leaves these alone)',
		location: 'app/globals.css (--nav-h, --hero-pt)',
	},
	{
		task: 'Routes that need a light-on-dark nav',
		location: 'data/config/navigation.js (DARK_NAV_ROUTES)',
	},
	{
		task: 'Replace the site logo (both versions)',
		location: 'public/images/logos/business-name.png, business-name-white.png',
	},
	{
		task: 'Footer business name; drop "Powered by" if decided',
		location: 'components/layout/footer/Footer.js, FooterBottomBar.js',
	},
];

const ProjectChecklist = () => {
	return (
		<div className='section-x-padding py-4'>
			<h2 className='opacity-30 mb-1'>New Project Setup</h2>
			<p className='text-paragraph mb-2'>
				The full per-client flow is the Start Here checklist:{' '}
				<a href='/start-here' className='text-primary font-black underline'>
					localhost:3000/start-here
				</a>{' '}
				(dev only, from <code>START-HERE.html</code>). Below are the few items it
				doesn&apos;t cover.
			</p>
			<div className='rounded border border-dark/10 shadow-soft overflow-hidden'>
				<table className='w-full text-left border-collapse'>
					<thead>
						<tr className='bg-dark/[0.03] border-b border-dark/10'>
							<th className='text-caption uppercase tracking-wide text-dark/50 px-1.5 py-1'>
								Task
							</th>
							<th className='text-caption uppercase tracking-wide text-dark/50 px-1.5 py-1'>
								Location
							</th>
						</tr>
					</thead>
					<tbody>
						{CHECKLIST.map(({ task, location }, index) => (
							<tr
								key={index}
								className={
									index !== CHECKLIST.length - 1
										? 'border-b border-dark/10'
										: ''
								}
							>
								<td className='text-paragraph px-1.5 py-1.5 align-top'>
									{task}
								</td>
								<td className='px-1.5 py-1 align-center'>
									<code className='text-dark/70'>{location}</code>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
};

export default ProjectChecklist;
