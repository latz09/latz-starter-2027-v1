// scripts/lib/seed-copy.mjs
// Seed copy from the schema plan (spec 16 B6): the value of every copy field in
// docs/seed/ comes from docs/figma-cache/<node>/copy.json through the plan's copy
// ids, by the fixed rules below, so Phase 1 never retypes a string. Claude writes
// everything else in the seed files (title, seo, CTA urls, $image paths, numbers);
// this module owns only the copy-field values and its own `copy:` part of `_todo`.
//
// Which file:
//   - a page (query standalone / compound)  docs/seed/<page file key>.json ('' -> home)
//     with one object per section group
//   - a setting (navigation, siteSettings, seoSettings)  docs/seed/<type>.json, "_type" set
//   - a collection  docs/seed/<type-in-kebab>-items.json, a top-level array, one
//     document per item, "_id" <type>-01, -02 ... (stable)
//   - detail pages (dynamic routes) write nothing: their items are the collection's.
//
// Field rules (status final only; the text is copied exactly, byte for byte):
//   string, text, url   exactly one copy id -> its text (more than one is a problem:
//                       make the field paragraphs, or split it)
//   paragraphs          one array entry per id, in order
//   richText            one normal block per id: { _type: block, children: [{ text }] }
//   image               { alt } from imageNodes[0].altCopy ($image is Claude's)
//   images              one { alt } item per image node that has an altCopy
//   cta, object         a nested object from `of`
//   array (with `of`)   N items, N = the most ids any child field lists (or image
//                       nodes); item i takes each child's i-th id (paragraphs: [it])
//   anything else       not copy: left to Claude
// placeholder / missing / conflict: the key is never written; when the file has no
// value for it, a `copy: <field> (<status>)` note goes into that object's `_todo`.
// Placeholder copy then comes from the content draft (Claude), conflict is a
// question for Alyssa, missing one for the client.
//
// Merge: final values are always (re)written, every other key is kept, so a rerun
// after Figma copy changes updates the copy and nothing Claude wrote.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pageFileKey } from './names.mjs';

const SCALAR = new Set(['string', 'text', 'url']);
const TODO_RE = /(^| \| )copy: .*$/;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

export const seedFileFor = {
	page: (p) => `${pageFileKey(p.key) || 'home'}.json`,
	setting: (s) => `${s.type}.json`,
	collection: (c) => `${kebab(c.type)}-items.json`,
};

// The number of items an array-like field holds: the most ids any child lists.
function itemCount(fields) {
	let n = 0;
	for (const f of fields || []) {
		if (f.copy && f.copy.status !== 'missing') n = Math.max(n, f.copy.ids.length);
		if (f.imageNodes) n = Math.max(n, f.imageNodes.length);
		if (f.type === 'object' || f.type === 'cta') n = Math.max(n, itemCount(f.of));
	}
	return n;
}

// Resolve one field list into { values: { name: value }, gaps: [text], problems }.
// index: the array item being built (null outside an array).
function resolveFields(fields, ctx, where, index = null) {
	const values = {};
	const gaps = [];
	for (const f of fields || []) {
		const at = where.endsWith(':') ? `${where}${f.name}` : `${where}.${f.name}`;
		const pick = (ids) => (index === null ? ids : ids[index] === undefined ? [] : [ids[index]]);
		const text = (id) => {
			const s = ctx.lookup(id);
			if (!s) ctx.problems.push(`${at}: copy id ${id} isn't in the store (rerun npm run figma-copy)`);
			return s?.text;
		};

		if (f.copy) {
			const ids = pick(f.copy.ids);
			if (f.copy.status !== 'final' || ids.length === 0) {
				gaps.push(`${f.name} (${f.copy.status === 'final' ? 'no copy for this item' : f.copy.status})`);
				continue;
			}
			if (SCALAR.has(f.type)) {
				if (ids.length > 1) {
					ctx.problems.push(`${at}: a ${f.type} field takes one copy id, the plan lists ${ids.length} (make it paragraphs, or split the field)`);
					continue;
				}
				values[f.name] = text(ids[0]);
			} else if (f.type === 'paragraphs') {
				values[f.name] = ids.map(text);
			} else if (f.type === 'richText') {
				values[f.name] = ids.map((id) => ({ _type: 'block', children: [{ text: text(id) }] }));
			}
			ctx.fields.push({ path: at, ids, value: values[f.name] });
			continue;
		}

		if (f.type === 'image' && f.imageNodes) {
			const node = index === null ? f.imageNodes[0] : f.imageNodes[index];
			if (node?.altCopy) {
				values[f.name] = { alt: text(node.altCopy) };
				ctx.fields.push({ path: `${at}.alt`, ids: [node.altCopy], value: values[f.name].alt });
			} else gaps.push(`${f.name}.alt (none in the design)`);
			continue;
		}
		if (f.type === 'images' && f.imageNodes) {
			if (index !== null) {
				ctx.problems.push(`${at}: an image array inside an array item isn't seeded from copy; write it by hand`);
				continue;
			}
			const items = f.imageNodes.filter((n) => n.altCopy).map((n) => ({ alt: text(n.altCopy) }));
			if (items.length) {
				values[f.name] = items;
				items.forEach((it, i) => ctx.fields.push({ path: `${at}[${i}].alt`, ids: [f.imageNodes.filter((n) => n.altCopy)[i].altCopy], value: it.alt }));
			}
			if (items.length < f.imageNodes.length) gaps.push(`${f.name} (${f.imageNodes.length - items.length} image(s) with no alt in the design)`);
			continue;
		}
		if ((f.type === 'object' || f.type === 'cta') && f.of) {
			const r = resolveFields(f.of, ctx, at, index);
			if (Object.keys(r.values).length) values[f.name] = r.values;
			gaps.push(...r.gaps.map((g) => `${f.name}.${g}`));
			continue;
		}
		if (f.type === 'array' && f.of) {
			if (index !== null) {
				ctx.problems.push(`${at}: an array inside an array item isn't seeded from copy; write it by hand`);
				continue;
			}
			const n = itemCount(f.of);
			const items = [];
			for (let i = 0; i < n; i++) {
				const r = resolveFields(f.of, ctx, `${at}[${i}]`, i);
				items.push(r.values);
				gaps.push(...r.gaps.map((g) => `${f.name}[${i}].${g}`));
			}
			if (items.length) values[f.name] = items;
		}
		// any other kind is not copy
	}
	return { values, gaps };
}

// Merge resolved copy into an existing object: copy values win (recursively for
// objects and arrays), every other key is kept; the `copy:` part of `_todo` is
// replaced, and a gap is noted only when the file has no value for that key.
function merge(existing, values, gaps) {
	const out = isObj(existing) ? { ...existing } : {};
	for (const [k, v] of Object.entries(values)) {
		if (Array.isArray(v) && v.every((x) => isObj(x) && x._type !== 'block') && Array.isArray(out[k])) {
			out[k] = v.map((item, i) => merge(out[k][i], item, []));
			for (let i = v.length; i < out[k].length; i++) out[k].push(out[k][i]);
		} else if (isObj(v) && isObj(out[k])) out[k] = merge(out[k], v, []);
		else out[k] = v;
	}
	const open = gaps.filter((g) => {
		let v = out;
		for (const s of g.slice(0, g.indexOf(' (')).match(/[^.[\]]+/g) || []) v = v?.[/^\d+$/.test(s) ? Number(s) : s];
		return v === undefined || v === '' || (Array.isArray(v) && !v.length);
	});
	const base = typeof out._todo === 'string' ? out._todo.replace(TODO_RE, '') : '';
	const note = open.length ? `copy: ${open.join('; ')}` : '';
	const todo = base && note ? `${base} | ${note}` : base || note;
	if (todo) out._todo = todo;
	else delete out._todo;
	return out;
}

const readJson = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined);

// Build every seed file's new content. Returns { files: [{ rel, data }], fields, problems }.
// fields: every copy value written, { path, ids, value } (for --check and the summary).
export function buildSeedCopy(plan, { lookup, seedDir, seedRel = 'docs/seed' }) {
	const ctx = { lookup, problems: [], fields: [] };
	const files = [];
	const open = (plan.decisions || []).filter((d) => d.status === 'open');
	if (open.length) ctx.problems.push(`${open.length} decision(s) still open (${open.map((d) => d.id).join(', ')}): answer them first; Phase 1 starts with none open`);

	for (const p of plan.pages) {
		if (p.query === 'detail') continue;
		const name = seedFileFor.page(p);
		let data = readJson(path.join(seedDir, name)) ?? {};
		for (const s of p.sections || []) {
			const r = resolveFields(s.fields, ctx, `${name}:${s.group}`);
			data = { ...data, [s.group]: merge(data[s.group], r.values, r.gaps) };
		}
		files.push({ rel: `${seedRel}/${name}`, data });
	}
	for (const s of plan.settings || []) {
		const name = seedFileFor.setting(s);
		const r = resolveFields(s.fields, ctx, `${name}:`);
		const data = merge(readJson(path.join(seedDir, name)), r.values, r.gaps);
		files.push({ rel: `${seedRel}/${name}`, data: { _type: s.type, ...data } });
	}
	for (const c of plan.collections || []) {
		const name = seedFileFor.collection(c);
		const existing = readJson(path.join(seedDir, name));
		const list = Array.isArray(existing) ? existing : [];
		const n = itemCount(c.fields);
		const data = [];
		for (let i = 0; i < n; i++) {
			const id = `${c.type}-${String(i + 1).padStart(2, '0')}`;
			const r = resolveFields(c.fields, ctx, `${name}:${id}`, i);
			const old = list.find((d) => d?._id === id);
			data.push({ _type: c.type, _id: id, ...merge(old, r.values, r.gaps) });
		}
		data.push(...list.filter((d) => !data.some((x) => x._id === d?._id)));
		if (data.length) files.push({ rel: `${seedRel}/${name}`, data });
	}
	return { files, fields: ctx.fields, problems: ctx.problems };
}

// Read a value at a seed path: `home.json:hero.cards[1].title`,
// `seoSettings.json:phone`, `bread-items.json:bread-01.name`.
function valueAt(seedDir, where) {
	const cut = where.indexOf(':');
	const file = where.slice(0, cut);
	let rest = where.slice(cut + 1);
	let v = readJson(path.join(seedDir, file));
	const doc = rest.match(/^([a-z][A-Za-z0-9]*-\d{2,})\.(.*)$/);
	if (doc && Array.isArray(v)) {
		v = v.find((d) => d?._id === doc[1]);
		rest = doc[2];
	}
	for (const s of rest.match(/[^.[\]]+/g) || []) v = v?.[/^\d+$/.test(s) ? Number(s) : s];
	return v;
}

// Every final copy value in the seed files equals copy.json, byte for byte.
// Returns [{ path, expected, actual }] for each mismatch.
export function checkSeedCopy(plan, { lookup, seedDir }) {
	const { fields, problems } = buildSeedCopy({ ...plan, decisions: [] }, { lookup, seedDir });
	const bad = problems.map((p) => ({ path: p, expected: null, actual: null }));
	for (const f of fields) {
		const actual = valueAt(seedDir, f.path);
		if (JSON.stringify(actual) !== JSON.stringify(f.value)) bad.push({ path: f.path, expected: f.value, actual });
	}
	return bad;
}
