// Rich text (Portable Text) renderer, spec 16 B18. Pairs with the schema partial
// sanity/schemaTypes/partials/richTextField.js and the query fragment
// data/queries/fragments/PORTABLE_TEXT_FRAGMENT.js.
//
// <PortableText value={body} />
//
// Headings start one level under the page h1: h2, h3, h4. Body text takes
// .text-paragraph and captions .text-caption (both follow --body-color).
import { PortableText as BasePortableText, stegaClean } from 'next-sanity';
import Link from 'next/link';
import SanityImage from '@/components/ui/SanityImage';

const IMAGE_WIDTH = 1200;
const LINK = 'underline underline-offset-4 hover:opacity-70';

const PARAGRAPH = 'text-paragraph mt-1 first:mt-0';
const LIST = 'text-paragraph mt-1 first:mt-0 pl-1.5 space-y-0.5';

const BodyLink = ({ value, children }) => {
	const href = stegaClean(value?.href || '').trim();
	if (!href) return children;
	if (href.startsWith('/') && !href.startsWith('//')) {
		return (
			<Link href={href} className={LINK}>
				{children}
			</Link>
		);
	}
	const newTab = /^(https?:)?\/\//i.test(href);
	return (
		<a href={href} className={LINK} {...(newTab && { target: '_blank', rel: 'noopener noreferrer' })}>
			{children}
		</a>
	);
};

// Nothing renders until the image is uploaded: a seeded block has alt and
// caption but no asset yet.
const BodyImage = ({ value }) => {
	if (!value?.asset) return null;
	const ratio = value.asset.metadata?.dimensions?.aspectRatio || 3 / 2;
	return (
		<figure className='mt-1.5 first:mt-0'>
			<SanityImage
				image={value}
				alt={stegaClean(value.alt) || ''}
				customSize={{ width: IMAGE_WIDTH, height: Math.round(IMAGE_WIDTH / ratio), quality: 90 }}
				className='w-full h-auto rounded'
			/>
			{value.caption && <figcaption className='text-caption mt-0.5'>{value.caption}</figcaption>}
		</figure>
	);
};

const H2 = ({ children }) => <h2 className='mt-2 first:mt-0'>{children}</h2>;

const components = {
	block: {
		normal: ({ children }) => <p className={PARAGRAPH}>{children}</p>,
		// The page already has its h1: one pasted into the text becomes an h2.
		h1: H2,
		h2: H2,
		h3: ({ children }) => <h3 className='mt-1.5 first:mt-0'>{children}</h3>,
		h4: ({ children }) => <h4 className='mt-1.5 first:mt-0'>{children}</h4>,
		blockquote: ({ children }) => (
			<blockquote className='text-paragraph italic mt-1.5 first:mt-0 border-l-4 border-primary pl-1.5'>
				{children}
			</blockquote>
		),
	},
	list: {
		bullet: ({ children }) => <ul className={`${LIST} list-disc`}>{children}</ul>,
		number: ({ children }) => <ol className={`${LIST} list-decimal`}>{children}</ol>,
	},
	marks: { link: BodyLink },
	types: { bodyImage: BodyImage },
};

const PortableText = ({ value, className = '' }) => {
	if (!value?.length) return null;
	return (
		<div className={className}>
			<BasePortableText value={value} components={components} />
		</div>
	);
};

export default PortableText;
