#!/usr/bin/env node
// scripts/docs-index.mjs  (npm run docs)
// Shows what /schema and /section will see in docs/: the Figma links in
// docs/figma.json (spec 16 B2: unfilled template, filled or invalid; per page the
// desktop and mobile frame and their node ids, the sections with link and / or
// screenshot, shared components; cross-checked against the build plan's pages
// and design tier), the Figma design as screenshots (pages and sections in
// order, with the schema group and
// component name each maps to), the optional background docs it found (overview,
// wireframe, content draft, design brief), the build plan (docs/build-plan.md,
// runbook A0: filled, still the template, <...> placeholders left, or missing;
// informational, never an
// error), the seed files in docs/seed/, and any screenshots whose names don't
// match the convention. Pure Node, read-only.
//
//   npm run docs            human-readable
//   npm run docs -- --json  machine-readable (skills read this)

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readDocs } from './lib/docs.mjs';
import { pageType, pageRoute, pageQueryName } from './lib/names.mjs';
import { c } from './lib/args.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(ROOT, 'docs');
const JSON_OUT = process.argv.includes('--json');

const { sources, pages, seed, buildPlan, figma, problems, notes } = readDocs(DOCS);
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');

// ── docs/figma.json against the screenshots and the build plan ──────────────
const shotName = (file) => file.replace(/\.[^.]+$/, '');
const figmaPages = figma.pages.map((p) => {
	const shots = pages.find((s) => s.slug === p.fileKey)?.sections || [];
	const sections = p.sections.map((s) => {
		const shot = shots.find((x) => shotName(x.file) === s.key);
		return { key: s.key, figmaName: s.figmaName, node: s.node || null, mobileNode: s.mobileNode || null, screenshot: shot ? shot.file : null };
	});
	// Screenshots of this page that no figma.json section names (only once sections exist).
	const screenshotOnly = sections.length ? shots.filter((x) => !sections.some((s) => s.key === shotName(x.file))).map((x) => x.file) : [];
	return { key: p.key, fileKey: p.fileKey, desktop: p.desktop, mobile: p.mobile, sections, screenshotOnly };
});
const filled = figma.status === 'filled' || figma.status === 'invalid';
const keys = figma.pages.map((p) => p.key);
const crossCheck = {
	// null until both sides have a page list.
	buildPlan: filled && keys.length && buildPlan.pages.length
		? { missing: buildPlan.pages.filter((k) => !keys.includes(k)), extra: keys.filter((k) => !buildPlan.pages.includes(k)) }
		: null,
	tier: { figma: figma.tier, buildPlan: buildPlan.tier, matches: !figma.tier || !buildPlan.tier || figma.tier === buildPlan.tier },
	// Screenshot pages with no figma.json page (only when figma.json is filled in).
	screenshotPagesNotInFigma: filled && keys.length ? pages.filter((s) => !figma.pages.some((p) => p.fileKey === s.slug)).map((s) => s.slug) : [],
};
for (const e of figma.errors) problems.push(`docs/figma.json: ${e}`);
if (crossCheck.buildPlan?.missing.length) notes.push(`build plan lists page(s) docs/figma.json doesn't: ${crossCheck.buildPlan.missing.join(', ')}`);
if (crossCheck.buildPlan?.extra.length) notes.push(`docs/figma.json has page(s) the build plan doesn't list: ${crossCheck.buildPlan.extra.join(', ')}`);
if (!crossCheck.tier.matches) notes.push(`design tier differs: build plan says ${buildPlan.tier}, docs/figma.json says ${figma.tier}`);
if (crossCheck.screenshotPagesNotInFigma.length) notes.push(`screenshots for page(s) docs/figma.json doesn't list: ${crossCheck.screenshotPagesNotInFigma.join(', ')}`);

if (JSON_OUT) {
	const out = {
		// docs/figma.json (spec 16 B2). status: filled | template (unfilled) | invalid | missing.
		// errors: schema problems ("<field> <problem>"). Per page: desktop / mobile
		// { link, node } (mobile null when there is no mobile frame), sections with
		// their screenshot file (null when none), screenshotOnly: screenshots no
		// section names. crossCheck: build plan pages (missing / extra) and tier.
		figma: {
			file: figma.file ? rel(figma.file) : null,
			status: figma.status,
			errors: figma.errors,
			tier: figma.tier,
			fileLink: figma.fileLink,
			styleGuide: figma.styleGuide,
			pages: figmaPages,
			shared: figma.shared,
			crossCheck,
		},
		// docs/build-plan.md (runbook A0). status: filled | template | placeholders | missing.
		// placeholders: the <...> slots still unfilled. pages / tier: as written in the plan.
		buildPlan: { file: buildPlan.file ? rel(buildPlan.file) : null, status: buildPlan.status, placeholders: buildPlan.placeholders, pages: buildPlan.pages, tier: buildPlan.tier },
		// Optional background docs. content is a list (every content draft found).
		sources: Object.fromEntries(
			Object.entries(sources).map(([k, v]) => [k, Array.isArray(v) ? v.map(rel) : v ? rel(v) : null]),
		),
		pages: pages.map((pg) => ({
			slug: pg.slug,
			route: pageRoute(pg.slug),
			type: pageType(pg.slug),
			query: pageQueryName(pg.slug),
			sections: pg.sections.map((s) => ({ order: s.num, section: s.section, group: s.group, component: s.component, file: s.file })),
			seedFile: seed.find((f) => f.slug === pg.slug) ? rel(seed.find((f) => f.slug === pg.slug).file) : null,
		})),
		seed: seed.map((f) => ({ name: f.name, file: rel(f.file), page: f.slug })),
		problems,
		notes,
	};
	console.log(JSON.stringify(out, null, 2));
	process.exit(problems.length ? 1 : 0);
}

console.log(c.bold('\nFigma links (docs/figma.json)'));
const nodeLabel = (l) => (l.node ? c.dim(`node ${l.node}`) : c.red('no node-id in the link'));
if (figma.status === 'missing') {
	console.log(`  ${c.yellow('–')} docs/figma.json  ${c.yellow('missing')} ${c.dim('(the starter ships the template; screenshots are the fallback)')}`);
} else if (figma.status === 'template') {
	console.log(`  ${c.yellow('–')} docs/figma.json  ${c.yellow('unfilled (still the starter template)')} ${c.dim('fill in file, styleGuide, tier, pages; delete the _template line (runbook A5.1)')}`);
} else {
	const mark = figma.status === 'filled' ? c.green('✓') : c.red('✗');
	console.log(`  ${mark} docs/figma.json  ${figma.status === 'filled' ? '' : c.red('invalid (see Problems)  ')}${c.dim(`tier ${figma.tier ?? '?'}`)}`);
	if (figma.styleGuide) console.log(`    style guide  ${nodeLabel(figma.styleGuide)}`);
	for (const p of figmaPages) {
		const frames = [p.desktop ? `desktop ${nodeLabel(p.desktop)}` : c.red('no desktop'), p.mobile ? `mobile ${nodeLabel(p.mobile)}` : c.yellow('no mobile frame')];
		console.log(`  ${c.bold(p.key)}${p.fileKey !== p.key ? c.dim(` (${p.fileKey})`) : ''}  ${frames.join(c.dim(' · '))}`);
		if (!p.sections.length) console.log(c.dim('    no sections yet (/schema fills them in)'));
		for (const s of p.sections) {
			const via = [s.node ? c.green('link') : null, s.screenshot ? c.green('screenshot') : null].filter(Boolean).join(' + ') || c.red('neither');
			console.log(`    ${s.key.padEnd(34)} ${via}${s.mobileNode ? c.dim(' · mobile node') : ''}  ${c.dim(`"${s.figmaName}"`)}`);
		}
		for (const f of p.screenshotOnly) console.log(`    ${c.yellow(f)} ${c.yellow('screenshot only: no section in figma.json names it')}`);
	}
	const shared = Object.entries(figma.shared);
	if (shared.length) {
		console.log(c.dim('  shared components:'));
		for (const [name, refs] of shared) console.log(`    <${name}/>  ${c.dim(refs.map((r) => `${r.page} ${r.node}`).join(', '))}`);
	}
	if (crossCheck.buildPlan) {
		const { missing, extra } = crossCheck.buildPlan;
		console.log(missing.length || extra.length
			? `  ${c.yellow('–')} build plan pages: ${missing.length ? `missing here ${missing.join(', ')}` : ''}${missing.length && extra.length ? '; ' : ''}${extra.length ? `not in the plan ${extra.join(', ')}` : ''}`
			: `  ${c.green('✓')} same pages as the build plan`);
	}
}

console.log(c.bold('\nFigma design as screenshots'));
const shotCount = pages.reduce((n, p) => n + p.sections.length, 0);
console.log(shotCount
	? c.dim(`  the ${shotCount} screenshot(s) under Pages. Figma wins wherever a doc disagrees.`)
	: figma.status === 'filled'
		? c.dim('  none (fine: docs/figma.json has the links; screenshots are the fallback)')
		: c.yellow('  no page screenshots and no filled docs/figma.json yet: /schema needs the Figma design'));

console.log(c.bold('\nOptional background docs'));
for (const [k, v] of Object.entries(sources)) {
	const files = Array.isArray(v) ? v : v ? [v] : [];
	const label = k === 'content' ? 'content draft' : k;
	console.log(`  ${files.length ? c.green('✓') : c.yellow('–')} ${label.padEnd(14)} ${files.length ? files.map(rel).join(', ') : c.dim('not found (fine)')}`);
}

console.log(c.bold('\nBuild plan (runbook A0)'));
if (buildPlan.status === 'filled') {
	console.log(`  ${c.green('✓')} ${rel(buildPlan.file)}  ${c.dim('/schema designs around its Custom items')}`);
} else if (buildPlan.status === 'template') {
	console.log(`  ${c.yellow('–')} ${rel(buildPlan.file)}  ${c.yellow('still the starter template')} ${c.dim('(fill it in, delete the marker line)')}`);
} else if (buildPlan.status === 'placeholders') {
	const shown = buildPlan.placeholders.slice(0, 5).join(', ');
	const more = buildPlan.placeholders.length > 5 ? ` +${buildPlan.placeholders.length - 5} more` : '';
	console.log(`  ${c.yellow('–')} ${rel(buildPlan.file)}  ${c.yellow('placeholders left:')} ${shown}${more}`);
} else {
	console.log(`  ${c.yellow('–')} docs/build-plan.md  ${c.yellow('missing')} ${c.dim('(/schema will ask whether the site has custom pieces)')}`);
}
if (buildPlan.file) {
	console.log(`    design tier  ${buildPlan.tier ? buildPlan.tier : c.yellow('not set (Essentials / Full, spec 16 S17)')}`);
	if (buildPlan.pages.length) console.log(`    pages        ${buildPlan.pages.join(', ')}`);
}

console.log(c.bold(`\nPages (${pages.length})`));
if (!pages.length) console.log(c.dim('  no page screenshots found'));
for (const pg of pages) {
	const hasSeed = seed.some((f) => f.slug === pg.slug);
	console.log(`  ${c.bold(pg.slug)}  ${c.dim(`${pageRoute(pg.slug)} · ${pageType(pg.slug)}`)}  ${hasSeed ? c.green('seed file ✓') : c.dim('no seed file')}`);
	for (const s of pg.sections) {
		console.log(`    ${String(s.num).padStart(2, '0')}  ${s.section.padEnd(24)} ${c.dim(`group ${s.group} · <${s.component}/>`)}`);
	}
}

if (seed.length) {
	console.log(c.bold(`\nSeed files (docs/seed/, ${seed.length})`));
	for (const f of seed) console.log(`  ${c.dim('·')} ${f.name}.json${f.slug ? '' : c.dim('  (not a page with screenshots: needs its own _type)')}`);
}

if (notes.length) {
	console.log(c.bold('\nNotes'));
	for (const n of notes) console.log(`  ${c.yellow('•')} ${n}`);
}
if (problems.length) {
	console.log(c.bold('\nProblems'));
	for (const pb of problems) console.log(`  ${c.red('✗')} ${pb}`);
	console.log('');
	process.exit(1);
}
console.log('');
