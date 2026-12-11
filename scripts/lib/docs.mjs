// scripts/lib/docs.mjs
// Reads the per-client docs/ folder: the Figma design (the page screenshots,
// the one required input) and the optional background docs (overview,
// wireframe, content draft, design brief, matched loosely by keyword). Also
// reports the seed files in docs/seed/. Screenshots are named
//
//   NN-<page-slug>-page-<section-name>.ext
//   01-home-page-landing-hero.png   02-home-page-intro.png
//
// NN restarts per page and sets section order. <page-slug> picks the page and
// schema type; <section-name> becomes the schema group (landingHero), the
// component (<LandingHero/>) and the /section argument. docs/style-guide/ is
// ignored (that is /theme's folder), and so is docs/seed/ (the files npm run
// seed writes into Sanity). Used by docs-index.mjs, /schema, /section, seed.
// Also reports docs/build-plan.md (runbook A0): filled, still the starter's
// template (first line is the build-plan: template marker), marker gone but
// <...> placeholders left, or missing. And docs/figma.json (spec 16 B2): the
// project's Figma links, checked against figma.schema.json (readFigma below).

import { readdirSync, statSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { sectionGroup, sectionComponent, toPascal, pageFileKey, RESERVED_SECTIONS } from './names.mjs';
import { validateFile } from './validate.mjs';
import { nodeIdFromLink, pageParts } from './figma.mjs';

const IMAGE_RE = /\.(png|jpe?g|webp)$/i;
// NN-<slug>-page-<section>.ext  — slug and section are lowercase, hyphenated.
const SHOT_RE = /^(\d{2,})-([a-z0-9]+(?:-[a-z0-9]+)*)-page-([a-z0-9]+(?:-[a-z0-9]+)*)\.(png|jpe?g|webp)$/i;
// Order matters: a file is assigned to the FIRST key it matches, so the more
// specific "content" wins ("wireframe-content-draft.html" is a content draft).
// Only overview/wireframe/brief keep a single newest file; content drafts keep
// all matches (a designer may hand over one per page).
const SOURCE_KEYS = { content: /content/i, overview: /overview/i, wireframe: /wireframe/i, brief: /brief/i };
const MULTI_KEYS = new Set(['content']);
const SOURCE_EXT = /\.(html?|md|txt|pdf)$/i;
const BUILD_PLAN = 'build-plan.md';
const BUILD_PLAN_MARKER = /build-plan:\s*template/i;

// The template's fill-in slots look like <Client Name> or <date>. Code spans,
// code blocks and HTML comments are skipped (a filled plan may quote `<Hero/>`).
function findPlaceholders(text) {
	const prose = text
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/```[\s\S]*?```/g, '')
		.replace(/`[^`\n]*`/g, '');
	return [...new Set([...prose.matchAll(/<[^<>\n]{1,200}>/g)].map((m) => m[0]))];
}

// The build plan's page list: the "Pages and Sanity content:" line, split on
// commas, backticks dropped, lowercased (home, about, blog/[slug]). [] while it
// is still a <...> slot.
function planPages(text) {
	const m = text.match(/Pages and Sanity content:\s*(.+)/i);
	if (!m || /^</.test(m[1].trim())) return [];
	return m[1]
		.replace(/`/g, '')
		.replace(/\.\s*$/, '')
		.split(/\s*,\s*|\s+and\s+/)
		.map((s) => s.trim().toLowerCase())
		.filter((s) => s && !/[<>]/.test(s));
}

// The build plan's design tier (spec 16 S17): "**Design tier:** Essentials".
// 'essentials' | 'full' | null (still the <Essentials / Full> slot, or absent).
function planTier(text) {
	const m = text.match(/Design tier:\**\s*([A-Za-z]+)/i);
	const tier = m?.[1].toLowerCase();
	return tier === 'essentials' || tier === 'full' ? tier : null;
}

// docs/build-plan.md (runbook A0): { file, status, placeholders, pages, tier }
// with status 'filled', 'template' (the starter's marker is still in its first
// lines), 'placeholders' (marker gone, but <...> slots left unfilled) or
// 'missing'. placeholders lists the unfilled slots (also for 'template').
// pages and tier are read from the plan's text ([] / null when not filled in).
export function readBuildPlan(docsDir) {
	const file = path.join(docsDir, BUILD_PLAN);
	if (!existsSync(file)) return { file: null, status: 'missing', placeholders: [], pages: [], tier: null };
	const text = readFileSync(file, 'utf8');
	const head = text.split(/\r?\n/).slice(0, 3).join('\n');
	const placeholders = findPlaceholders(text);
	const status = BUILD_PLAN_MARKER.test(head) ? 'template' : placeholders.length ? 'placeholders' : 'filled';
	return { file, status, placeholders, pages: planPages(text), tier: planTier(text) };
}

// docs/figma.json (spec 16 B2). Returns
//   { file, status, errors, tier, fileLink, styleGuide, pages, shared }
//   status: 'filled' | 'template' (the _template marker is there) | 'invalid'
//           (fails figma.schema.json: errors lists each as "<field> <problem>")
//           | 'missing'
//   pages:  [{ key, fileKey, desktop: { link, node }, mobile: { link, node } | null,
//              sections: [{ key, figmaName, node, mobileNode }] }]  in file order
//   shared: { <component>: [{ page, node }] }
// root is the repo root (the validator reads docs/schemas/ from it).
export function readFigma(root) {
	const rel = 'docs/figma.json';
	const file = path.join(root, rel);
	const empty = { file: null, status: 'missing', errors: [], tier: null, fileLink: null, styleGuide: null, pages: [], shared: {} };
	if (!existsSync(file)) return empty;
	const { ok, errors } = validateFile(root, rel, 'figma.schema.json');
	let data = null;
	try {
		data = JSON.parse(readFileSync(file, 'utf8'));
	} catch {
		return { ...empty, file, status: 'invalid', errors: errors.map((e) => `${e.path} ${e.message}`) };
	}
	const link = (l) => (l ? { link: l, node: nodeIdFromLink(l) } : null);
	const pages = Object.entries(data?.pages && typeof data.pages === 'object' ? data.pages : {}).map(([key, value]) => {
		const { desktop, mobile, sections } = pageParts(value);
		return { key, fileKey: pageFileKey(key), desktop: link(desktop), mobile: link(mobile), sections };
	});
	const status = !ok ? 'invalid' : typeof data._template === 'string' ? 'template' : 'filled';
	return {
		file,
		status,
		errors: errors.map((e) => `${e.path} ${e.message}`),
		tier: data.tier ?? null,
		fileLink: data.file ?? null,
		styleGuide: link(data.styleGuide),
		pages,
		shared: data.shared && typeof data.shared === 'object' ? data.shared : {},
	};
}

// Read docs/ and return { sources, pages, seed, buildPlan, problems, notes }.
//   sources: { overview, wireframe, brief } -> absolute path or null,
//            content -> [absolute paths] (newest first, may be empty)
//   pages:   [{ slug, sections: [{ num, section, file, group, component }] }]
//            pages ordered home-first then alphabetical; sections by num.
//   seed:    [{ file, name, slug|null }] the *.json files in docs/seed/
//            (slug is set when the file name is a page slug in `pages`)
//   buildPlan: readBuildPlan() above
//   figma:   readFigma() above (docsDir's parent is the repo root)
export function readDocs(docsDir) {
	const problems = [];
	const notes = [];
	const emptySources = { overview: null, wireframe: null, brief: null, content: [] };
	if (!existsSync(docsDir)) {
		return { sources: emptySources, pages: [], seed: [], buildPlan: { file: null, status: 'missing', placeholders: [], pages: [], tier: null }, figma: readFigma(path.dirname(docsDir)), problems: ['docs/ folder not found'], notes };
	}
	const buildPlan = readBuildPlan(docsDir);
	const figma = readFigma(path.dirname(docsDir));

	const entries = readdirSync(docsDir, { withFileTypes: true })
		.filter((e) => e.isFile())
		.map((e) => e.name);

	// ── Optional background docs: keyword match ───────────────────────────────
	// Each file goes to the first key it matches. Newest wins per key, except
	// the multi keys (content drafts), which keep every match, newest first.
	const sources = { ...emptySources };
	const claimed = new Map(); // key -> [{ n, mtime }]
	for (const n of entries) {
		if (!SOURCE_EXT.test(n)) continue;
		const key = Object.keys(SOURCE_KEYS).find((k) => SOURCE_KEYS[k].test(n));
		if (!key) continue;
		if (!claimed.has(key)) claimed.set(key, []);
		claimed.get(key).push({ n, mtime: statSync(path.join(docsDir, n)).mtimeMs });
	}
	for (const [key, list] of claimed) {
		list.sort((a, b) => b.mtime - a.mtime || a.n.localeCompare(b.n));
		if (MULTI_KEYS.has(key)) {
			sources[key] = list.map((m) => path.join(docsDir, m.n));
		} else {
			sources[key] = path.join(docsDir, list[0].n);
			if (list.length > 1) notes.push(`${list.length} files match "${key}"; using newest: ${list[0].n}`);
		}
	}

	// ── Screenshots ───────────────────────────────────────────────────────────
	const byPage = new Map();
	for (const name of entries) {
		if (!IMAGE_RE.test(name)) continue;
		const m = name.match(SHOT_RE);
		if (!m) {
			problems.push(`${name}: does not match NN-<slug>-page-<section>.ext (e.g. 01-home-page-landing-hero.png)`);
			continue;
		}
		const num = parseInt(m[1], 10);
		const slug = m[2].toLowerCase();
		const section = m[3].toLowerCase();
		if (RESERVED_SECTIONS.has(section)) {
			problems.push(`${name}: section "${section}" is reserved (collides with the schema's ${section} field). Rename the section.`);
			continue;
		}
		if (!byPage.has(slug)) byPage.set(slug, []);
		byPage.get(slug).push({ num, section, file: name });
	}

	// Order, derive names, catch duplicate section names per page.
	const pages = [];
	for (const [slug, shots] of byPage) {
		shots.sort((a, b) => a.num - b.num || a.section.localeCompare(b.section));
		const seen = new Map();
		const sections = shots.map((s) => {
			if (seen.has(s.section)) {
				problems.push(`${slug}: section "${s.section}" appears twice (${seen.get(s.section)} and ${s.file}). Section names must be unique per page.`);
			}
			seen.set(s.section, s.file);
			return {
				num: s.num,
				section: s.section,
				file: s.file,
				group: sectionGroup(s.section),
				component: sectionComponent(s.section),
			};
		});
		pages.push({ slug, sections });
	}
	pages.sort((a, b) => (a.slug === 'home' ? -1 : b.slug === 'home' ? 1 : a.slug.localeCompare(b.slug)));

	// ── Seed files (docs/seed/*.json) ─────────────────────────────────────────
	const seed = [];
	const seedDir = path.join(docsDir, 'seed');
	if (existsSync(seedDir)) {
		for (const e of readdirSync(seedDir, { withFileTypes: true })) {
			if (!e.isFile() || !/\.json$/i.test(e.name) || e.name.startsWith('_')) continue;
			const name = e.name.replace(/\.json$/i, '');
			seed.push({ file: path.join(seedDir, e.name), name, slug: pages.some((p) => p.slug === name) ? name : null });
		}
		seed.sort((a, b) => a.name.localeCompare(b.name));
	}

	return { sources, pages, seed, buildPlan, figma, problems, notes };
}

// ── The section list per page (spec 16 B10) ─────────────────────────────────
// The one reader npm run report and new-section share. A page's sections come
// from docs/figma.json (its `sections`, in file order) when figma.json is
// filled and the page has them; otherwise from the screenshots in docs/
// (NN-<slug>-page-<section>.png). Returns
//   { pages: [{ key, slug, source, sections }], figma, docs }
//   key:     the route key (figma.json's key; for a screenshot-only page its slug)
//   slug:    the filename-safe form (pageFileKey: blog/[slug] -> blog-slug)
//   source:  'figma' | 'screenshots'
//   sections: [{ num, section, key, group, component, node, mobileNode, file }]
//            key is NN-<slug>-page-<section> (the screenshot name without its
//            extension); node/mobileNode are set from figma.json, file from a
//            screenshot.
// figma.json pages come first in file order, then screenshot pages it doesn't
// list (home first, then alphabetical).
export function readPageSections(root) {
	const docs = readDocs(path.join(root, 'docs'));
	const figma = docs.figma;
	const shots = new Map(docs.pages.map((p) => [p.slug, p]));
	const fromShots = (key, slug) => ({
		key,
		slug,
		source: 'screenshots',
		sections: (shots.get(slug)?.sections || []).map((s) => ({ ...s, key: s.file.replace(/\.[^.]+$/, ''), node: null, mobileNode: null })),
	});
	const pages = [];
	if (figma.status === 'filled') {
		for (const fp of figma.pages) {
			if (!fp.sections.length) {
				pages.push(fromShots(fp.key, fp.fileKey));
				continue;
			}
			const sections = fp.sections.map((s) => {
				const { num, section } = parseSectionKey(s.key, fp.fileKey);
				return { num, section, key: s.key, group: sectionGroup(section), component: sectionComponent(section), node: s.node, mobileNode: s.mobileNode ?? null, file: null };
			});
			pages.push({ key: fp.key, slug: fp.fileKey, source: 'figma', sections });
		}
	}
	for (const p of docs.pages) {
		if (!pages.some((x) => x.slug === p.slug)) pages.push(fromShots(p.slug, p.slug));
	}
	return { pages, figma, docs };
}

// '03-blog-slug-page-related-posts' on page blog-slug -> { num: 3, section: 'related-posts' }.
// The page part is matched exactly first, so a page key that holds "-page-"
// (landing-page) still splits right.
export function parseSectionKey(key, fileKey) {
	const exact = String(key).match(new RegExp(`^(\\d{2,})-${fileKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-page-(.+)$`));
	const m = exact || String(key).match(/^(\d{2,})-.+?-page-(.+)$/);
	return m ? { num: parseInt(m[1], 10), section: m[2] } : { num: 0, section: String(key) };
}

// Find a section on a page, loosely: exact slug, else the only section whose
// name ends with or contains the query. Returns { section } or { candidates }.
// pages: readPageSections().pages or readDocs().pages (both carry slug + sections).
export function findSection(pages, slug, query) {
	const page = pages.find((p) => p.slug === slug);
	if (!page) return { error: `no sections listed for page "${slug}" (docs/figma.json or screenshots)`, candidates: pages.map((p) => p.slug) };
	const q = String(query).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
	const exact = page.sections.find((s) => s.section === q);
	if (exact) return { section: exact };
	const loose = page.sections.filter((s) => s.section.endsWith(q) || s.section.includes(q));
	if (loose.length === 1) return { section: loose[0] };
	return { error: loose.length ? `"${query}" is ambiguous on ${slug}` : `no section matching "${query}" on ${slug}`, candidates: page.sections.map((s) => s.section) };
}

export { toPascal };
