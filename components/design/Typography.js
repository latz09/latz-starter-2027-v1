import { siteTone, themePreview } from '@/data/config/theme';

// Renders one row per style in data/config/theme.js → themePreview.typography,
// so /design always shows THIS client's real type scale after `npm run theme`
// (including per-client classes like Paragraph Large/Small, or a missing
// Overline). `tag` is the element; `className` applies the style (null for
// h1-h6, styled by their base rule). Label colours follow the site's mode.

// The heading-size classes `npm run theme` writes (.text-h1 ... .text-h6: a
// heading's size on any element, <h2 className="text-h3">). Written out here
// so Tailwind's `content` sees them: a @layer components rule no file names is
// purged. A level the guide doesn't have renders at the inherited size.
const HEADING_SIZES = [
	{ className: 'text-h1', sample: 'Heading 1 size' },
	{ className: 'text-h2', sample: 'Heading 2 size' },
	{ className: 'text-h3', sample: 'Heading 3 size' },
	{ className: 'text-h4', sample: 'Heading 4 size' },
	{ className: 'text-h5', sample: 'Heading 5 size' },
	{ className: 'text-h6', sample: 'Heading 6 size' },
];

const labelClasses = `text-[0.75rem] font-semibold uppercase tracking-[0.05em] ${siteTone.muted} mb-1`;

export const Typography = () => {
	return (
		<div className='px-1 sm:px-1.25 md:px-2.5 lg:px-5 3xl:max-w-[130rem] 3xl:mx-auto space-y-3 m-2'>
			{themePreview.typography.map((style, i) => {
				const Tag = style.tag;
				return (
					<div key={`${style.label}-${i}`} className={`border-b ${siteTone.border} pb-2`}>
						<p className={labelClasses}>
							{style.label}
							{style.className ? (
								<span className='font-mono lowercase tracking-normal'> .{style.className}</span>
							) : null}
						</p>
						<Tag className={style.className || undefined}>{style.sample}</Tag>
					</div>
				);
			})}

			<div className='pb-2'>
				<p className={labelClasses}>
					Heading sizes
					<span className='font-mono lowercase tracking-normal'> .text-h1 … .text-h6 (on a p)</span>
				</p>
				<div className='space-y-1'>
					{HEADING_SIZES.map((h) => (
						<p key={h.className} className={h.className}>
							{h.sample}
							<span className={`font-mono ${siteTone.muted}`}> .{h.className}</span>
						</p>
					))}
				</div>
			</div>
		</div>
	);
};
