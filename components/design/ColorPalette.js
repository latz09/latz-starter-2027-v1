// components/design/ColorPalette.js
import resolveConfig from 'tailwindcss/resolveConfig';
import tailwindConfig from '@/tailwind.config.js';
import Section from '../layout/Section';
import { siteTone, themePreview } from '@/data/config/theme';

const fullConfig = resolveConfig(tailwindConfig);

// The colour roles npm run theme sets in app/globals.css (@gen:themeColors).
// Drawn from the CSS variables themselves, so they show what the site uses.
const ROLES = [
	{ label: 'Headings and .text-* classes', cssVar: '--heading-color' },
	{ label: 'Body text', cssVar: '--body-color' },
	{ label: 'Accent', cssVar: '--accent-color' },
	{ label: 'Page background', cssVar: '--site-bg' },
];

const ColorPalette = () => {
	const colors = fullConfig.theme.colors;

	// Slot list + the guide's names come from data/config/theme.js; the hexes
	// are read live from the resolved Tailwind config so they can't drift.
	// Card colours follow the site's mode (siteTone); text uses starter classes
	// every client has (npm run theme defines or aliases them).
	const brandColors = themePreview.colors.map((c) => ({ name: c.name, var: c.slot }));

	return (
		<Section className={`px-1 sm:px-1.25 md:px-2.5 lg:px-5 3xl:max-w-[130rem] 3xl:mx-auto border ${siteTone.border} shadow-soft`}>
			<div className={`${siteTone.card} p-4 rounded`}>
				<h2 className='mb-2'>Color Palette</h2>
				<div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-1.5'>
					{brandColors.map((color) => (
						<div
							key={color.var}
							className={`group h-[16rem] overflow-hidden rounded border ${siteTone.border}`}
						>
							<div
								className='h-8 w-full group-hover:h-full transition-all duration-300'
								style={{ backgroundColor: colors[color.var] }}
							/>
							<div className='p-1 space-y-0.25'>
								<p className='text-subheading font-semibold'>{color.name}</p>
								<p className={`text-caption ${siteTone.muted} uppercase`}>
									{colors[color.var]}
								</p>
								<p className={`text-caption font-mono ${siteTone.muted}`}>bg-{color.var}</p>
							</div>
						</div>
					))}
				</div>

				<h3 className='mt-3 mb-1.5'>Text and background</h3>
				<div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-1.5'>
					{ROLES.map((role) => (
						<div key={role.cssVar} className={`overflow-hidden rounded border ${siteTone.border}`}>
							<div className={`h-4 w-full border-b ${siteTone.border}`} style={{ backgroundColor: `var(${role.cssVar})` }} />
							<div className='p-1 space-y-0.25'>
								<p className='text-subheading font-semibold'>{role.label}</p>
								<p className={`text-caption font-mono ${siteTone.muted}`}>var({role.cssVar})</p>
							</div>
						</div>
					))}
				</div>
				<p className='mt-1.5'>Body text sample: this line has no class, so it takes --body-color.</p>
			</div>
		</Section>
	);
};

export default ColorPalette;
