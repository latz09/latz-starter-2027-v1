// scripts/lib/blog-templates.mjs
// The files npm run add-blog writes over the stubs new-page and new-section made
// (spec 16 P14). Sanity files: 2 spaces, no semicolons. App and data files: tabs.
// No classes here: the section components are new-section stubs, so the page's
// look comes from /section building them from the Figma design. Backticks and
// ${ } that belong to the OUTPUT are escaped.

const SEO_PROJECTION = `seo{
    title,
    description,
    keywords,
    ogImage{ asset->{url}, hotspot },
    noIndex,
  }`;

export const blogPageSchema = `// schemaTypes/blogPage.js
// The /blog list page's own copy (npm run add-blog). The posts and categories
// are the blogPost and category collections, not fields here. /schema adds the
// section groups the design has; the hero below is the usual start.

import { seoField } from './partials/seoField'

export default {
  name: 'blogPage',
  type: 'document',
  title: 'Blog Page',
  groups: [
    { name: 'hero', title: '① Hero' },
    { name: 'seo', title: '🔍 SEO' },
  ],
  fields: [
    {
      name: 'title',
      type: 'string',
      title: 'Title',
      initialValue: 'Blog',
    },
    {
      name: 'hero',
      type: 'object',
      title: 'Hero',
      group: 'hero',
      fields: [
        { name: 'heading', type: 'string', title: 'Heading' },
        { name: 'subheading', type: 'text', title: 'Subheading', rows: 2 },
      ],
    },
    ...seoField.map((f) => ({ ...f, group: 'seo' })),
  ],
  preview: {
    select: { title: 'title' },
  },
}
`;

export const blogPostSchema = `// schemaTypes/blogPost.js
// A blog post (npm run add-blog). One page per post at /blog/<slug>. The body is
// rich text: components/ui/PortableText.js renders it.

import { altField } from './partials/altField'
import { richTextField } from './partials/richTextField'
import { seoField } from './partials/seoField'

export default {
  name: 'blogPost',
  type: 'document',
  title: 'Blog Post',
  groups: [{ name: 'seo', title: '🔍 SEO' }],
  fields: [
    {
      name: 'title',
      type: 'string',
      title: 'Title',
      validation: (Rule) => Rule.required(),
    },
    {
      name: 'slug',
      type: 'slug',
      title: 'Slug',
      options: { source: 'title' },
      validation: (Rule) => Rule.required(),
    },
    {
      name: 'publishedAt',
      type: 'datetime',
      title: 'Published',
      initialValue: () => new Date().toISOString(),
    },
    { name: 'excerpt', type: 'text', title: 'Excerpt', rows: 3 },
    {
      name: 'mainImage',
      type: 'image',
      title: 'Main Image',
      options: { hotspot: true },
      fields: [altField],
    },
    {
      name: 'category',
      type: 'reference',
      title: 'Category',
      to: [{ type: 'category' }],
    },
    { name: 'body', title: 'Body', ...richTextField },
    ...seoField.map((f) => ({ ...f, group: 'seo' })),
  ],
  orderings: [
    {
      title: 'Newest first',
      name: 'publishedDesc',
      by: [{ field: 'publishedAt', direction: 'desc' }],
    },
  ],
  preview: {
    select: { title: 'title', subtitle: 'category.title', media: 'mainImage' },
  },
}
`;

export const categorySchema = `// schemaTypes/category.js
// A blog category (npm run add-blog). Posts point at one through their
// "category" reference.

export default {
  name: 'category',
  type: 'document',
  title: 'Category',
  fields: [
    {
      name: 'title',
      type: 'string',
      title: 'Title',
      validation: (Rule) => Rule.required(),
    },
    {
      name: 'slug',
      type: 'slug',
      title: 'Slug',
      options: { source: 'title' },
      validation: (Rule) => Rule.required(),
    },
  ],
  orderings: [
    {
      title: 'Title',
      name: 'titleAsc',
      by: [{ field: 'title', direction: 'asc' }],
    },
  ],
  preview: {
    select: { title: 'title' },
  },
}
`;

// One compound query: the page, every post (newest first) and the categories.
export const blogPageQuery = `export const FETCH_BLOG_PAGE_QUERY = \`{
  "page": *[_type == "blogPage" && _id == "blogPage"][0]{
    title,
    hero{ heading, subheading },
    ${SEO_PROJECTION}
  },
  "blogPosts": *[_type == "blogPost" && defined(slug.current)] | order(publishedAt desc){
    _id,
    title,
    "slug": slug.current,
    publishedAt,
    excerpt,
    mainImage{ alt, asset->{url}, hotspot },
    category->{ title, "slug": slug.current }
  },
  "categories": *[_type == "category" && defined(slug.current)] | order(title asc){
    _id,
    title,
    "slug": slug.current
  }
}\`
`;

export const blogPostQuery = `import { PORTABLE_TEXT_FRAGMENT } from '@/data/queries/fragments/PORTABLE_TEXT_FRAGMENT';

export const FETCH_BLOG_POST_QUERY = \`*[_type == "blogPost" && slug.current == $slug][0]{
  title,
  publishedAt,
  excerpt,
  mainImage{ alt, asset->{url}, hotspot },
  category->{ title, "slug": slug.current },
  body[]{ \${PORTABLE_TEXT_FRAGMENT} },
  ${SEO_PROJECTION}
}\`;
`;

export const blogListPage = `import { buildPageMetadata as BPM } from '@/utils/seo/buildPageMetadata';
import { fetchContent as fc } from '@/utils/cms/fetchContent';
import { FETCH_BLOG_PAGE_QUERY as Q } from '@/data/queries/pages/FETCH_BLOG_PAGE_QUERY';
import PageContainer from '@/components/animations/PageContainer';
import Hero from '@/components/sections/Blog/Hero';
import PostList from '@/components/sections/Blog/PostList';

export async function generateMetadata() {
\treturn BPM({ slug: '/blog', query: Q });
}

const Blog = async () => {
\tconst data = await fc(Q);
\t// Compound query: { page, blogPosts, categories }. Page groups spread as props.
\tconst { hero } = data?.page || {};
\tconst { blogPosts, categories } = data || {};

\treturn (
\t\t<PageContainer>
\t\t\t<Hero {...hero} />
\t\t\t<PostList blogPosts={blogPosts} categories={categories} />
\t\t</PageContainer>
\t);
};

export default Blog;

export const revalidate = 10;
`;

export const blogPostPage = `import { notFound } from 'next/navigation';
import { buildPageMetadata as BPM } from '@/utils/seo/buildPageMetadata';
import { fetchContent as fc } from '@/utils/cms/fetchContent';
import { sanityClient } from '@/utils/cms/sanityConnection';
import { FETCH_BLOG_POST_QUERY as Q } from '@/data/queries/blogPost/FETCH_BLOG_POST_QUERY';
import { FETCH_BLOG_POST_SLUGS_QUERY as SLUGS_Q } from '@/data/queries/blogPost/FETCH_BLOG_POST_SLUGS_QUERY';
import PageContainer from '@/components/animations/PageContainer';
import Section from '@/components/layout/Section';
import PortableText from '@/components/ui/PortableText';
import Hero from '@/components/sections/BlogSlug/Hero';

export async function generateStaticParams() {
\t// Build time, no request scope: never fc() here (draftMode() throws).
\t// sanityClient is null with no Sanity project, so fall back to no params.
\tconst items = (await sanityClient?.fetch(SLUGS_Q)) || [];
\treturn items.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }) {
\tconst { slug } = await params;
\t// params: BPM falls back to the post's own title when it has no SEO title.
\treturn BPM({ slug: \`/blog/\${slug}\`, query: Q, params: { slug }, itemImage: 'mainImage' });
}

const BlogPost = async ({ params }) => {
\tconst { slug } = await params;
\tconst data = await fc(Q, { slug });
\t// Unknown slug: the (site) 404, inside the normal shell.
\tif (!data) notFound();
\tconst { title, publishedAt, category, mainImage, body } = data;

\treturn (
\t\t<PageContainer>
\t\t\t<Hero heading={title} publishedAt={publishedAt} category={category} mainImage={mainImage} />
\t\t\t{body?.length > 0 && (
\t\t\t\t<Section>
\t\t\t\t\t<PortableText value={body} />
\t\t\t\t</Section>
\t\t\t)}
\t\t</PageContainer>
\t);
};

export default BlogPost;

export const revalidate = 10;
`;

// Seed stubs: structure and notes only, no invented copy. A missing value is a
// left-out key plus a _todo (docs/README.md "Seed files").
export const seedPosts = [
	{
		_type: 'blogPost',
		_id: 'blogPost-01',
		_todo:
			'fill from the Figma blog design, one post per card it shows: title, slug.current, publishedAt, excerpt, mainImage.alt, body (rich text blocks, see .claude/skills/schema/seed.md), seo. Leave a key out until its copy exists. category is a reference: add { "_ref": "category-01" } once the category is seeded.',
	},
];

export const seedCategories = [
	{
		_type: 'category',
		_id: 'category-01',
		_todo: 'fill from the Figma blog design, one category per filter it shows: title, slug.current. Leave a key out until its copy exists.',
	},
];
