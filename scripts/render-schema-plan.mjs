// scripts/render-schema-plan.mjs
// Renders the schema plan (spec 16 B6): docs/schema-plan.json, the only source,
// -> docs/schema-plan.md, the view /schema Phases 1-3 read. Copy ids are resolved
// to their text from docs/figma-cache/<node>/copy.json, so the text in the view is
// exactly what figma-copy extracted; the JSON never carries it. Refuses a plan
// that fails its schema (an unknown copy id fails it). Never edit the markdown:
// change the JSON and rerun.
//
//   npm run render-schema-plan                 docs/schema-plan.json
//   npm run render-schema-plan -- <file>       another plan file (a fixture)

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs, ok, fail } from './lib/args.mjs';
import { writeGenerated } from './lib/render.mjs';
import { copyFilesFor, validateFile } from './lib/validate.mjs';
import { copyIdNodeKey, copyPath, readCopyIndex } from './lib/figma-copy.mjs';

export const PLAN = 'docs/schema-plan.json';

// Markdown-safe inline text: one line, pipes escaped (table cells).
const cell = (s) => String(s ?? '').replace(/\r?\n/g, ' ').replace(/\|/g, '\\|');
const code = (s) => `\`${s}\``;

export function renderSchemaPlan(root, rel = PLAN) {
	const check = validateFile(root, rel, 'schema-plan.schema.json');
	if (!check.ok) throw new Error(`${rel} fails its schema:\n  ${check.errors.map((x) => `${x.path} ${x.message}`).join('\n  ')}`);
	const plan = JSON.parse(readFileSync(path.join(root, rel), 'utf8'));
	const out = rel.replace(/\.json$/, '.md');

	// Copy text by id: the store, or the example copy files for an example.
	const exampleFiles = copyFilesFor(root, rel);
	const cache = new Map();
	const textOf = (id) => {
		if (exampleFiles) {
			if (!cache.has('*')) cache.set('*', readCopyIndex(root, exampleFiles));
			return cache.get('*').get(id)?.text;
		}
		const key = copyIdNodeKey(id);
		if (!cache.has(key)) cache.set(key, readCopyIndex(root, [copyPath(key)]));
		return cache.get(key).get(id)?.text;
	};
	const quote = (ids) => (ids || []).map((id) => `${code(id)} "${cell(textOf(id))}"`).join('<br>');

	const L = [];
	const decisions = plan.decisions || [];
	const open = decisions.filter((d) => d.status === 'open');
	const questions = plan.questions || [];
	const openQ = questions.filter((q) => q.status === 'open');

	L.push('# Schema plan', '');
	L.push(`- Phase: **${plan.phase}** · tier: ${plan.tier} · updated ${plan.updatedAt}`);
	L.push(`- Design check: ${plan.designCheck ? `${code(plan.designCheck.review)}, ${plan.designCheck.items} item(s)` : 'none'}`);
	L.push(`- SEO plan: ${plan.seoPlan ? code(plan.seoPlan) : 'not read (none yet)'}`);
	L.push(`- Open: ${open.length} decision(s), ${openQ.length} question(s)`);
	L.push('- Copy text below is resolved from `docs/figma-cache/<node>/copy.json` (npm run figma-copy); the JSON holds only the ids.');
	L.push('');

	// ── Fields table ──
	const fieldRows = (fields, prefix = '') => {
		const rows = [];
		for (const f of fields || []) {
			const name = `${prefix}${f.name}`;
			const limits = [f.min !== undefined ? `min ${f.min}` : '', f.max !== undefined ? `max ${f.max}` : ''].filter(Boolean).join(', ');
			let copy = '';
			let text = '';
			if (f.copy) {
				copy = f.copy.status;
				text = quote(f.copy.ids);
				if (f.copy.status === 'conflict') text += `<br>mobile: ${quote(f.copy.mobileIds)}`;
				if (f.copy.note) text += `${text ? '<br>' : ''}_${cell(f.copy.note)}_`;
			}
			if (f.imageNodes) {
				copy = copy || 'image';
				text = f.imageNodes.map((n) => `node ${code(n.node)}${n.altCopy ? `, alt ${quote([n.altCopy])}` : ''}`).join('<br>');
			}
			const note = f.note ? ` _${cell(f.note)}_` : '';
			rows.push(`| ${code(name)} | ${f.type}${limits ? ` (${limits})` : ''} | ${copy} | ${text}${note} |`);
			rows.push(...fieldRows(f.of, `${name}.`));
		}
		return rows;
	};
	const fieldTable = (fields) => (fields?.length ? ['| Field | Type | Copy | Text / source |', '|---|---|---|---|', ...fieldRows(fields), ''] : ['_No fields._', '']);

	const sharedName = new Map((plan.sharedComponents || []).map((c) => [c.id, c.name]));
	const collType = new Map((plan.collections || []).map((c) => [c.id, c.type]));

	L.push('## Pages', '');
	for (const p of plan.pages) {
		L.push(`### ${p.key} (${code(`/${p.slug}`)})`, '');
		L.push(`- Type ${code(p.type)}, ${p.query} query${p.collections?.length ? `, collections: ${p.collections.map((c) => code(collType.get(c) ?? c)).join(', ')}` : ''}`);
		L.push(`- Desktop ${p.desktop ? code(p.desktop) : '-'} · mobile ${p.mobile ? code(p.mobile) : '-'}`);
		if (p.note) L.push(`- ${p.note}`);
		L.push('');
		for (const s of p.sections || []) {
			L.push(`#### ${s.key}: "${s.figmaName}"`, '');
			L.push(`- Node ${code(s.node)}${s.mobileNode ? ` · mobile ${code(s.mobileNode)}` : ''} · group ${code(s.group)} · component ${code(s.component)}${s.shared?.length ? ` · shared: ${s.shared.map((id) => code(sharedName.get(id) ?? id)).join(', ')}` : ''}`);
			if (s.note) L.push(`- ${s.note}`);
			L.push('', ...fieldTable(s.fields));
		}
	}

	L.push('## Shared components', '');
	if (!plan.sharedComponents.length) L.push('_None._', '');
	for (const c of plan.sharedComponents) {
		L.push(`- ${code(`components/ui/${c.name}.js`)} (${c.status}): used by ${c.usedBy.map(code).join(', ')}; props ${c.props.map(code).join(', ') || '-'}${c.note ? `. ${c.note}` : ''}`);
	}
	if (plan.sharedComponents.length) L.push('');

	L.push('## Collections', '');
	if (!plan.collections.length) L.push('_None._', '');
	for (const c of plan.collections) {
		L.push(`### ${code(c.type)}`, '', `- Used by ${c.usedBy.map(code).join(', ') || '-'} · route ${c.route ? code(c.route) : 'none'} · managed by ${c.managedBy}${c.note ? ` · ${c.note}` : ''}`, '', ...fieldTable(c.fields));
	}

	L.push('## Settings', '');
	if (!plan.settings.length) L.push('_None._', '');
	for (const s of plan.settings) L.push(`### ${code(s.type)}`, '', ...(s.note ? [s.note, ''] : []), ...fieldTable(s.fields));

	L.push('## Decisions', '');
	if (!decisions.length) L.push('_None yet._', '');
	const rounds = [...new Set(decisions.map((d) => d.round))].sort((a, b) => a - b);
	for (const r of rounds) {
		L.push(`### Round ${r}`, '');
		for (const d of decisions.filter((x) => x.round === r)) {
			const opt = new Map(d.options.map((o) => [o.key, o.label]));
			const answer = d.answer === null ? '' : opt.has(d.answer) ? `**${opt.get(d.answer)}** (${code(d.answer)})` : `"${cell(d.answer)}"`;
			L.push(`- **${code(d.id)}** [${d.status}] ${d.question}${d.about?.length ? ` _(about ${d.about.map(code).join(', ')})_` : ''}`);
			for (const o of d.options) L.push(`  - ${code(o.key)} ${o.label}${o.detail ? `: ${o.detail}` : ''}${o.key === d.recommendation ? ' **(recommended)**' : ''}`);
			if (d.why) L.push(`  - Why: ${d.why}`);
			if (answer) L.push(`  - Answer: ${answer}${d.answerNote ? `. ${d.answerNote}` : ''}`);
		}
		L.push('');
	}

	L.push('## Questions', '');
	if (!questions.length) L.push('_None._', '');
	for (const owner of ['jordan', 'client', 'alyssa']) {
		const list = questions.filter((q) => q.owner === owner);
		if (!list.length) continue;
		L.push(`### For ${owner}`, '');
		for (const q of list) L.push(`- **${code(q.id)}** [${q.status}] ${q.text}${q.about?.length ? ` _(about ${q.about.map(code).join(', ')})_` : ''}${q.answer ? `\n  - Answer: ${q.answer}` : ''}`);
		L.push('');
	}

	writeGenerated(root, out, L.join('\n'), { source: rel, command: `npm run render-schema-plan${rel === PLAN ? '' : ` -- ${rel}`}` });
	return out;
}

// ── CLI ──────────────────────────────────────────────────────────────────────
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	const root = process.cwd();
	const rel = (parseArgs(process.argv.slice(2))._[0] || PLAN).replace(/\\/g, '/');
	if (!existsSync(path.join(root, rel))) fail(`Not found: ${rel}. The /schema analysis writes it (runbook A5.3).`);
	try {
		ok(renderSchemaPlan(root, rel));
	} catch (err) {
		fail(err.message);
	}
}
