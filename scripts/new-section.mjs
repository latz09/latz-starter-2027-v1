#!/usr/bin/env node
// scripts/new-section.mjs  (npm run new-section -- <page> <section>)
// Scaffolds one section component and wires it into the page, so /section only
// has to build the real markup. Creates components/sections/<Page>/<Comp>.js
// (Section wrapper + props), imports it into the page file, and places
// <Comp /> in page order: docs/figma.json's sections list when the page has one
// (after the nearest earlier listed section already on the page, else first),
// else screenshot order (before the first later section already on the page),
// else before </PageContainer>. Idempotent. Pure Node.
//
//   npm run new-section -- home landing-hero
//   npm run new-section -- home hero          (loose: matches landing-hero)
//   npm run new-section -- "blog/[slug]" hero (any page file, by route key;
//                                              blog-slug, as in screenshot names,
//                                              finds the same page)
//   npm run new-section -- --shared ServiceCard
//
// --shared takes a component name listed under "shared" in docs/figma.json: one
// stub in components/ui/, imported and placed (before </PageContainer>) on every
// page that list names. A page that already uses it, in its page file or one of
// its section components, is left alone.
//
// /section calls this for the boilerplate, then builds the real component and
// wires the real spread props + data destructuring (see CLAUDE.md).

import { readFileSync, existsSync, mkdirSync, writeFileSync, globSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, c, step, ok, warn, info, fail } from './lib/args.mjs';
import { readText, writeText, insertAfterLast, insertBeforeFirst } from './lib/text.mjs';
import { slugify, pageFileKey, sectionGroup, sectionComponent, RESERVED_SECTIONS } from './lib/names.mjs';
import { findPage, pageFolderName } from './lib/routes.mjs';
import { readPageSections, readFigma, findSection } from './lib/docs.mjs';
import { STUB_MARKER } from './lib/report.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (rel) => path.join(ROOT, rel);
const USAGE = 'Usage: npm run new-section -- <page> <section-name>\n  npm run new-section -- --shared <ComponentName>';

const args = parseArgs(process.argv.slice(2));
const DRY = !!args['dry-run'];
const pending = []; // [label, fn] applied at the end unless --dry-run

guardStarter();

if (args.shared) shared();
else section();

// ── One page section ────────────────────────────────────────────────────────
function section() {
	const [pageArg, sectionArg] = args._;
	if (!pageArg || !sectionArg) fail(USAGE);

	const page = findPage(ROOT, pageArg);
	if (!page) fail(`no page file for "${pageArg}" under app/(site)/. Run /schema (or npm run new-page -- ${pageArg}) first.`);
	const slug = pageFileKey(page.key);

	// Resolve the section name against the page's section list (docs/figma.json
	// sections, else screenshots; loose), falling back to the raw name.
	let name = slugify(sectionArg);
	const { pages } = readPageSections(ROOT);
	const pagesDoc = pages.find((p) => p.slug === slug && p.sections.length);
	const found = findSection(pages.filter((p) => p.sections.length), slug, sectionArg);
	if (found.section) {
		name = found.section.section;
	} else if (found.candidates && pagesDoc) {
		fail(`${found.error}.\n  Sections on ${slug}: ${found.candidates.join(', ')}`);
	}
	if (RESERVED_SECTIONS.has(name)) fail(`section "${name}" is reserved (title/seo).`);

	const group = sectionGroup(name);
	const Comp = sectionComponent(name);
	const folder = pageFolderName(page.key);
	const compRel = `components/sections/${folder}/${Comp}.js`;

	step('new-section', `${c.bold(`${page.key} / ${name}`)}  ${c.dim(`<${Comp}/> · group ${group}`)}`);
	if (!found.section) {
		warn(`${slug} / ${name} is not in docs/figma.json's sections or the screenshots (NN-${slug}-page-${name}): npm run report won't see this section, and it goes at the end of the page.`);
	}

	createComponent(compRel, sectionStub(name, group, Comp));

	// Page order, so building out of order still gives the right page order.
	// figma.json: after the nearest earlier listed section already in the page,
	// else before the first later one, else first (right after <PageContainer>).
	// Screenshots: before the first section on the page with a higher number,
	// else before </PageContainer>. No list: before </PageContainer>.
	const list = found.section ? pagesDoc.sections : [];
	const at = list.indexOf(found.section);
	const place = !found.section
		? {}
		: pagesDoc.source === 'figma'
			? { earlier: list.slice(0, at).map((s) => s.component).reverse(), later: list.slice(at + 1).map((s) => s.component), first: true }
			: { later: list.filter((s) => s.num > found.section.num).map((s) => s.component) };
	wire(page.file, Comp, `@/components/sections/${folder}/${Comp}`, place, group);

	apply('Nothing to do; already wired.');
	console.log(
		`\n${c.dim('Next (/section builds it):')} destructure ${c.bold(group)} from the page's query data and\n` +
			`spread it (<${Comp} {...${group}} />), then build ${compRel} against the real fields.\n`,
	);
}

// ── One shared component, on every page that uses it ────────────────────────
function shared() {
	const Comp = args.shared === true ? '' : String(args.shared);
	if (!/^[A-Z][A-Za-z0-9]*$/.test(Comp)) fail(`${USAGE}\n  The name is PascalCase, as docs/figma.json "shared" writes it.`);
	const figma = readFigma(ROOT);
	if (figma.status !== 'filled') {
		fail(`docs/figma.json is ${figma.status}; fill it in first (npm run validate).${figma.errors.length ? `\n  ${figma.errors.join('\n  ')}` : ''}`);
	}
	const uses = figma.shared[Comp];
	if (!uses) fail(`"${Comp}" is not in docs/figma.json "shared". Listed: ${Object.keys(figma.shared).join(', ') || 'none'}.`);

	const compRel = `components/ui/${Comp}.js`;
	const importPath = `@/components/ui/${Comp}`;
	const keys = [...new Set(uses.map((u) => u.page))];

	step('new-section', `${c.bold(Comp)}  ${c.dim(`shared · ${keys.join(', ')}`)}`);
	createComponent(compRel, sharedStub(Comp));

	for (const key of keys) {
		const page = findPage(ROOT, key);
		if (!page) {
			warn(`no page file for "${key}": run npm run new-page for it, then run this again.`);
			continue;
		}
		const sections = globSync(`components/sections/${pageFolderName(page.key)}/*.js`, { cwd: ROOT });
		const used = [page.file, ...sections].find((f) => readFileSync(P(f), 'utf8').includes(`'${importPath}'`));
		if (used) {
			info(`${key}: already used in ${used.split(path.sep).join('/')}`);
			continue;
		}
		wire(page.file, Comp, importPath, {}, null);
	}

	apply('Nothing to do; already wired.');
	console.log(`\n${c.dim('Next (/section builds it):')} build ${compRel}, and move <${Comp} /> into the section that holds it if it isn't a whole band.\n`);
}

// ── Helpers ─────────────────────────────────────────────────────────────────
function createComponent(rel, contents) {
	if (existsSync(P(rel))) {
		info(`${rel} exists, leaving it`);
		return;
	}
	pending.push([`create ${rel}`, () => {
		mkdirSync(path.dirname(P(rel)), { recursive: true });
		writeFileSync(P(rel), contents);
	}]);
}

// Import into the page file and place a plain element (no spread yet) so the
// page builds before the group exists in scope; /section swaps in the real props.
// place: { earlier: [Comp, nearest first], later: [Comp], first: bool }.
function wire(pageFile, Comp, importPath, place, group) {
	const { earlier = [], later = [], first = false } = place;
	const { text: pageText, eol } = readText(P(pageFile));
	let next = pageText;
	const importLine = `import ${Comp} from '${importPath}';`;
	if (!next.includes(importLine)) {
		next = insertAfterLast(next, /^import .* from '.*';?$/, importLine);
	}
	if (!new RegExp(`<${Comp}\\b`).test(next)) {
		const lines = next.split('\n');
		const lineOf = (s) => lines.findIndex((l) => new RegExp(`^\\s*<${s}\\b`).test(l));
		const prev = earlier.map(lineOf).find((i) => i !== -1);
		const at = lines.findIndex((l) => later.some((s) => new RegExp(`^\\s*<${s}\\b`).test(l)));
		const open = first ? lines.findIndex((l) => /^\s*<PageContainer\b[^>]*>\s*$/.test(l)) : -1;
		if (prev !== undefined) {
			const indent = lines[prev].match(/^\s*/)[0];
			lines.splice(elementEndLine(lines, prev) + 1, 0, `${indent}<${Comp} />`);
			next = lines.join('\n');
		} else if (at !== -1) {
			const indent = lines[at].match(/^\s*/)[0];
			lines.splice(at, 0, `${indent}<${Comp} />`);
			next = lines.join('\n');
		} else if (open !== -1) {
			lines.splice(open + 1, 0, `${lines[open].match(/^\s*/)[0]}\t<${Comp} />`);
			next = lines.join('\n');
		} else if (next.includes('</PageContainer>')) {
			next = insertBeforeFirst(next, '</PageContainer>', `\t\t\t<${Comp} />`);
		} else {
			warn(`couldn't find </PageContainer> in ${pageFile}; add <${Comp}${group ? ` {...${group}}` : ''} /> by hand.`);
		}
	}
	if (next !== pageText) {
		pending.push([`wire <${Comp}/> into ${pageFile}`, () => writeText(P(pageFile), next, eol)]);
	}
}

// The last line of the JSX element that starts on line `start`: a self-closing
// tag (<Comp {...x} />, over any number of lines) or <Comp>...</Comp>. Braces
// and quotes inside the tag are skipped.
function elementEndLine(lines, start) {
	const text = lines.slice(start).join('\n');
	const name = text.match(/<([A-Za-z][\w.]*)/)?.[1];
	let depth = 0;
	let quote = null;
	for (let i = text.indexOf('<') + 1; i < text.length; i++) {
		const ch = text[i];
		if (quote) {
			if (ch === quote) quote = null;
		} else if (ch === '"' || ch === "'" || ch === '`') quote = ch;
		else if (ch === '{') depth++;
		else if (ch === '}') depth--;
		else if (depth === 0 && ch === '>') {
			const close = text[i - 1] === '/' ? i : text.indexOf(`</${name}>`, i);
			return start + text.slice(0, close === -1 ? i : close).split('\n').length - 1;
		}
	}
	return start;
}

function apply(nothing) {
	if (!pending.length) {
		info(nothing);
	} else if (DRY) {
		for (const [label] of pending) info(`would ${label}`);
	} else {
		for (const [label, fn] of pending) {
			fn();
			ok(label);
		}
	}
}

function sectionStub(name, group, Comp) {
	const isHero = /hero/.test(name);
	return `${STUB_MARKER}
import Section from '@/components/layout/Section';

// Stub created by new-section. /section builds the real markup from the
// screenshot and the page's query. When wired for real the page spreads the
// "${group}" schema group in as props (<${Comp} {...${group}} />) and this
// destructures the real named props (never one \`data\` object).${isHero ? `
// The hero holds the page's one h1: /schema Phase 3 removes the page's
// placeholder title, and renames \`heading\` if the group's field is called
// something else.` : ''}
const ${Comp} = (${isHero ? '{ heading }' : ''}) => {
	return (
		<Section${isHero ? " as='header'" : ''}>
			${isHero ? '<h1>{heading}</h1>\n\t\t\t' : ''}{/* TODO (/section): build the ${name} section */}
		</Section>
	);
};

export default ${Comp};
`;
}

function sharedStub(Comp) {
	return `// @stub new-section: delete this line once the component is built
// Shared component (docs/figma.json "shared"). /section builds it once, with
// generic named props and no section-specific copy; every page that uses it
// imports this file.
const ${Comp} = () => {
	return null; // TODO (/section): build ${Comp}
};

export default ${Comp};
`;
}

function guardStarter() {
	try {
		const pkg = JSON.parse(readFileSync(P('package.json'), 'utf8'));
		if (pkg.name === 'latz-starter') fail('new-section is for client projects. This is the starter.');
	} catch (e) {
		if (/starter/.test(e.message)) throw e;
	}
}
