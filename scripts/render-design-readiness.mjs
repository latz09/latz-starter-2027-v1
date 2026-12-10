// scripts/render-design-readiness.mjs
// Renders a design readiness check (spec 16 B24) for Alyssa:
// docs/reviews/<date>-design-readiness.json -> .html next to it. Plain language,
// grouped by page, each item with its frame link and the fix, manual checks last.
// npm run design-check runs this itself; run it by hand only to remake a view.
//
//   npm run render-design-readiness                 the newest review
//   npm run render-design-readiness -- <file | date>

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs, ok, fail } from './lib/args.mjs';
import { escapeHtml as e, writeGenerated } from './lib/render.mjs';
import { validateFile } from './lib/validate.mjs';

const DIR = 'docs/reviews';
const SUFFIX = '-design-readiness.json';

const LABEL = {
	'frame-name': 'Frame name',
	'mobile-missing': 'Mobile frame missing',
	'section-name': 'Section name',
	'stray-frame': 'Extra frame on the design page',
	'plan-missing': 'Page with no design',
	'plan-extra': 'Design with no page',
	'layer-name': 'Image or icon name',
	repeat: 'Repeated layers',
};

// Render one review; returns the HTML path. Refuses a file that fails its schema.
export function renderDesignReadiness(root, rel) {
	const check = validateFile(root, rel, 'design-readiness.schema.json');
	if (!check.ok) throw new Error(`${rel} fails its schema: ${check.errors.map((x) => `${x.path} ${x.message}`).join('; ')}`);
	const r = JSON.parse(readFileSync(path.join(root, rel), 'utf8'));
	const out = rel.replace(/\.json$/, '.html');

	const item = (i) => `
		<li class="item">
			<p class="tag">${e(LABEL[i.check] ?? i.check)}${i.tier === 'full' ? ' <span class="full">Full</span>' : ''}</p>
			<p>${e(i.problem)}</p>
			<p class="fix"><strong>Fix:</strong> ${e(i.fix)}</p>
			${i.link ? `<p class="link"><a href="${e(i.link)}">Open in Figma</a>${i.node ? ` <span class="node">${e(i.node)}</span>` : ''}</p>` : ''}
		</li>`;
	const group = (title, intro, list) =>
		list.length ? `<section><h2>${e(title)} <span class="count">${list.length}</span></h2>${intro ? `<p class="intro">${e(intro)}</p>` : ''}<ol>${list.map(item).join('')}</ol></section>` : '';

	const pageKeys = r.pages.map((p) => p.key);
	const pageGroups = r.pages
		.map((p) => {
			const list = r.items.filter((i) => i.page === p.key && !i.check.startsWith('plan-'));
			const frames = [p.desktop, p.mobile].filter(Boolean).map((f) => `<a href="${e(f.link)}">${e(f.name ?? f.node)}</a>`).join(' · ');
			if (!list.length) return `<section><h2>${e(p.key)} <span class="ok">ready</span></h2><p class="intro">${frames}</p></section>`;
			return group(p.key, null, list).replace('</h2>', `</h2><p class="intro">${frames}</p>`);
		})
		.join('');
	const canvas = r.items.filter((i) => i.check === 'stray-frame');
	const plan = r.items.filter((i) => i.check.startsWith('plan-'));
	const other = r.items.filter((i) => !canvas.includes(i) && !plan.includes(i) && !pageKeys.includes(i.page));

	const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Design readiness, ${e(r.date)}</title>
<style>
	body { font: 16px/1.5 system-ui, sans-serif; max-width: 52rem; margin: 2rem auto; padding: 0 1rem; color: #1d1d1f; }
	h1 { font-size: 1.6rem; margin-bottom: 0.25rem; }
	h2 { font-size: 1.2rem; margin: 2rem 0 0.5rem; border-bottom: 1px solid #ddd; padding-bottom: 0.25rem; }
	.meta, .intro, .node { color: #666; font-size: 0.9rem; }
	.count { background: #fff3cd; color: #7a5b00; border-radius: 1rem; padding: 0 0.5rem; font-size: 0.85rem; }
	.ok { background: #d9f2dd; color: #1e6b2c; border-radius: 1rem; padding: 0 0.5rem; font-size: 0.85rem; }
	.full { background: #e6e6fa; color: #3c3c8c; border-radius: 1rem; padding: 0 0.5rem; font-size: 0.8rem; }
	ol { padding-left: 1.25rem; }
	.item { margin-bottom: 1rem; }
	.item p { margin: 0.15rem 0; }
	.tag { font-weight: 600; }
	.fix { background: #f5f5f7; padding: 0.25rem 0.5rem; border-radius: 0.25rem; }
	a { color: #0b57d0; }
</style>
</head>
<body>
<h1>Design readiness check</h1>
<p class="meta">${e(r.date)} · ${r.tier === 'full' ? 'Full' : 'Essentials'} checklist · <a href="${e(r.file)}">Figma file</a></p>
<p>${r.items.length ? `${r.items.length} thing${r.items.length === 1 ? '' : 's'} to fix before the build starts, page by page. Each one links to the layer in Figma.` : 'Nothing to fix that the saved Figma data can show.'} The checks at the end can only be done in Figma, by eye.</p>
${pageGroups}
${group('On the design page', 'Frames that sit with the final designs but are no page of the site.', canvas)}
${group('Other', null, other)}
${group('Pages and the build plan (for Jordan)', 'Where the agreed page list and the design disagree.', plan)}
<section><h2>Check in Figma</h2><p class="intro">The saved data can't show these. Please check them by hand.</p>
<ul>${r.manual.map((m) => `<li class="item"><p class="tag">${e(m.title)}${m.tier === 'full' ? ' <span class="full">Full</span>' : ''}</p><p>${e(m.how)}</p></li>`).join('')}</ul></section>
</body>
</html>
`;
	writeGenerated(root, out, html, { source: rel, command: `npm run render-design-readiness -- ${rel}` });
	return out;
}

// ── CLI ──────────────────────────────────────────────────────────────────────
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	const root = process.cwd();
	const arg = parseArgs(process.argv.slice(2))._[0];
	let rel;
	if (!arg) {
		const dir = path.join(root, DIR);
		const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(SUFFIX)).sort() : [];
		if (!files.length) fail(`No ${DIR}/*${SUFFIX} yet. Run npm run design-check.`);
		rel = `${DIR}/${files.at(-1)}`;
	} else rel = /\.json$/.test(arg) ? arg.replace(/\\/g, '/') : `${DIR}/${arg}${SUFFIX}`;
	if (!existsSync(path.join(root, rel))) fail(`Not found: ${rel}`);
	try {
		ok(renderDesignReadiness(root, rel));
	} catch (err) {
		fail(err.message);
	}
}
