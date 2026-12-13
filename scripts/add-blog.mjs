#!/usr/bin/env node
// scripts/add-blog.mjs  (npm run add-blog)
// Opt-in blog module (spec 16 P14, O1). Off by default; a blog makes the build
// Standard (docs/build-plan.md). Adds, on top of the scripts that already know
// how to scaffold each piece:
//   - category schema         new-page --collection category
//   - blogPost schema + route new-page "blog/[slug]" --type blogPost
//                             (detail + slugs queries, mainDocuments /blog/:slug)
//   - /blog list page         new-page blog (blogPage singleton, PAGES entry)
//   - section stubs           new-section: blog hero, blog post-list, blog/[slug] hero
//   - the real fields         schemas, the compound list query, the detail query
//                             and both page files written over the stubs
//   - seed stubs              docs/seed/blog-posts.json, blog-categories.json
// The post body is the richTextField partial, rendered with components/ui/PortableText.
//
// Refuses, writing nothing, when a blog already exists: a blogPost schema, a
// blogPage or category schema, or any app/**/blog route.
//
//   npm run add-blog
//   npm run add-blog -- --dry-run      list what it would write, change nothing
//
// There is no --remove: npm run remove-page -- "blog/[slug]" and remove-page -- blog
// take the routes back out; docs/conventions/scripts.md says what they leave behind.
// Pure Node. Prompts every run (it writes many files), like figma-map --write.

import { existsSync, globSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, guardStarter, c, step, ok, info, fail } from './lib/args.mjs';
import { schemaDefining } from './lib/routes.mjs';
import {
	blogPageSchema,
	blogPostSchema,
	categorySchema,
	blogPageQuery,
	blogPostQuery,
	blogListPage,
	blogPostPage,
	seedPosts,
	seedCategories,
} from './lib/blog-templates.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (rel) => path.join(ROOT, rel);

const args = parseArgs(process.argv.slice(2));
const DRY = !!args['dry-run'];
const ALLOW_STARTER = !!args['allow-starter'];

guardStarter(ROOT, 'add-blog', args);

// ── Refuse when a blog exists ────────────────────────────────────────────
const found = [];
for (const type of ['blogPost', 'blogPage', 'category']) {
	const file = schemaDefining(ROOT, type);
	if (file) found.push(`${file} defines "${type}"`);
}
for (const dir of globSync('app/**/blog', { cwd: ROOT }).map((f) => f.split(path.sep).join('/')).sort()) {
	found.push(`${dir}/ is a blog route`);
}
for (const dir of ['data/queries/blogPost', 'components/sections/Blog', 'components/sections/BlogSlug']) {
	if (existsSync(P(dir))) found.push(`${dir}/ exists`);
}
if (existsSync(P('data/queries/pages/FETCH_BLOG_PAGE_QUERY.js'))) found.push('data/queries/pages/FETCH_BLOG_PAGE_QUERY.js exists');
if (found.length) {
	fail(`A blog already exists, so add-blog wrote nothing:\n  - ${found.join('\n  - ')}\n  To start over: npm run remove-page -- "blog/[slug]", then remove-page -- blog, then delete the blogPost and category schemas by hand (their files, their lines in schemaTypes/index.js and structure.js) and docs/seed/blog-*.json.`);
}

// ── The steps: existing scripts first, then the real content over their stubs ─
// Each is [script, args]. --allow-starter goes last (parseArgs gives a flag the next word).
const PAGE_STEPS = [
	['new-page', ['--collection', 'category', '--title', 'Categories', '--icon', 'Tag']],
	['new-page', ['blog/[slug]', '--type', 'blogPost', '--title', 'Blog Posts']],
	['new-page', ['blog', '--title', 'Blog']],
];
// After the page files are written, so new-section finds each section already
// imported and placed (with its real props) and only creates the component stub.
const SECTION_STEPS = [
	['new-section', ['blog', 'hero']],
	['new-section', ['blog', 'post-list']],
	['new-section', ['blog/[slug]', 'hero']],
];

// Files written over the stubs the steps above made (the refusal guarantees they are ours).
const CONTENT = [
	['sanity/schemaTypes/blogPage.js', blogPageSchema],
	['sanity/schemaTypes/blogPost.js', blogPostSchema],
	['sanity/schemaTypes/category.js', categorySchema],
	['data/queries/pages/FETCH_BLOG_PAGE_QUERY.js', blogPageQuery],
	['data/queries/blogPost/FETCH_BLOG_POST_QUERY.js', blogPostQuery],
	['app/(site)/blog/page.js', blogListPage],
	['app/(site)/blog/[slug]/page.js', blogPostPage],
];
const SEEDS = [
	['docs/seed/blog-posts.json', seedPosts],
	['docs/seed/blog-categories.json', seedCategories],
];

step('add-blog', `${c.bold('blog')}  ${c.dim('blogPost + category, /blog, /blog/[slug]')}`);

if (DRY) {
	for (const [script, a] of [...PAGE_STEPS, ...SECTION_STEPS]) info(`would run npm run ${script} -- ${a.join(' ')}`);
	for (const [rel] of CONTENT) info(`would write ${rel}`);
	for (const [rel] of SEEDS) info(`would write ${rel}`);
	console.log('');
	process.exit(0);
}

const before = snapshot();

const run = (script, a) => {
	const r = spawnSync(process.execPath, [P(`scripts/${script}.mjs`), ...a, ...(ALLOW_STARTER ? ['--allow-starter'] : [])], {
		cwd: ROOT,
		stdio: 'inherit',
	});
	if (r.status !== 0) {
		fail(`${script} ${a.join(' ')} failed (exit ${r.status}). add-blog stopped half way: see the list of changes with git status; fix it, or take the pieces out by hand.`);
	}
};

for (const [script, a] of PAGE_STEPS) run(script, a);
for (const [rel, text] of CONTENT) write(rel, text);
for (const [rel, data] of SEEDS) write(rel, JSON.stringify(data, null, '\t') + '\n');
for (const [script, a] of SECTION_STEPS) run(script, a);

// ── What it wrote ────────────────────────────────────────────────────────
const after = snapshot();
const created = [...after.keys()].filter((f) => !before.has(f)).sort();
const edited = [...after.keys()].filter((f) => before.has(f) && before.get(f) !== after.get(f)).sort();
step('add-blog', 'files');
for (const f of created) ok(`created ${f}`);
for (const f of edited) ok(`edited  ${f}`);
console.log(`
${c.bold('Next')}
  1. Tick Blog under Standard in docs/build-plan.md and add blog, blog/[slug] to its pages line.
  2. /schema and /section build the hero, post list and post header from the Figma design
     (the section components are stubs; npm run report lists them). The post body already renders
     with components/ui/PortableText.js.
  3. Fill docs/seed/blog-posts.json and blog-categories.json from the design (the _todo notes say what),
     then npm run seed -- --dry-run --offline.
  4. Studio and live preview: add a post and open /blog/<slug> in Presentation.
`);

// ── Helpers ──────────────────────────────────────────────────────────────
function write(rel, text) {
	mkdirSync(path.dirname(P(rel)), { recursive: true });
	writeFileSync(P(rel), text);
}

// path -> "size:mtime" for every file in the folders add-blog can touch.
function snapshot() {
	const map = new Map();
	const walk = (dir) => {
		if (!existsSync(P(dir))) return;
		for (const e of readdirSync(P(dir), { withFileTypes: true })) {
			const rel = `${dir}/${e.name}`;
			if (e.isDirectory()) walk(rel);
			else {
				const s = statSync(P(rel));
				map.set(rel, `${s.size}:${s.mtimeMs}`);
			}
		}
	};
	for (const dir of ['app', 'components', 'data', 'sanity', 'docs/seed']) walk(dir);
	return map;
}
