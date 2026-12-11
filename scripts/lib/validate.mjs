// scripts/lib/validate.mjs
// Shape checks for the project's JSON files (decision 0030, spec 16 B22).
// Schemas are standard JSON Schema draft 2020-12 in docs/schemas/ (the Portal
// imports them unchanged); docs/schemas/index.json maps file globs to them.
// Used by scripts/validate-json.mjs (npm run validate) and scripts/check.mjs.
//
// Every error names the file and the field path (`items[1].type`). Besides the
// schema, checks JSON Schema can't express: ids unique within a file, the
// top-level id equal to the file name (registry rows with idMatchesFilename),
// and per-type cross-references (TYPE_CHECKS below).

import { readFileSync, readdirSync, existsSync, globSync } from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { pageFileKey, RESERVED_SECTIONS } from './names.mjs';
import { nodeIdFromLink, pageParts } from './figma.mjs';
import { nodeFileKey } from './figma-store.mjs';
import { copyIdNodeKey, copyPath, readCopyIndex } from './figma-copy.mjs';

export const SCHEMAS_DIR = 'docs/schemas';
export const EXAMPLES_DIR = 'docs/schemas/examples';
const REGISTRY = `${SCHEMAS_DIR}/index.json`;

const posix = (p) => p.split(path.sep).join('/');

export function readRegistry(root) {
	const file = path.join(root, REGISTRY);
	if (!existsSync(file)) return [];
	return JSON.parse(readFileSync(file, 'utf8')).types || [];
}

// Every existing file a registry glob matches: [{ file, schema, type }].
export function registeredFiles(root) {
	const out = [];
	for (const t of readRegistry(root)) {
		const files = globSync(t.glob, { cwd: root }).map(posix).filter((f) => !f.startsWith(`${EXAMPLES_DIR}/`)).sort();
		for (const file of files) out.push({ file, schema: t.schema, type: t.type });
	}
	return out;
}

// The schema for one repo-relative file: its registry row, or for an example
// (docs/schemas/examples/<type>.<label>.json) <type>.schema.json.
export function schemaFor(root, rel) {
	const file = posix(rel);
	const hit = registeredFiles(root).find((r) => r.file === file);
	if (hit) return hit.schema;
	const m = file.startsWith(`${EXAMPLES_DIR}/`) && path.posix.basename(file).match(/^([a-z0-9-]+)\./);
	return m && existsSync(path.join(root, SCHEMAS_DIR, `${m[1]}.schema.json`)) ? `${m[1]}.schema.json` : null;
}

let cached = null;
function ajvFor(root) {
	if (cached?.root === root) return cached.ajv;
	const ajv = new Ajv2020({ allErrors: true, strict: true, strictTypes: false });
	addFormats(ajv, ['date-time', 'date']);
	const dir = path.join(root, SCHEMAS_DIR);
	for (const f of readdirSync(dir).filter((n) => n.endsWith('.schema.json')).sort()) {
		ajv.addSchema(JSON.parse(readFileSync(path.join(dir, f), 'utf8')));
	}
	cached = { root, ajv };
	return ajv;
}

// Validate one file. Returns { ok, errors: [{ path, message }] }.
export function validateFile(root, rel, schemaName) {
	let data;
	try {
		data = JSON.parse(readFileSync(path.join(root, rel), 'utf8'));
	} catch (error) {
		return { ok: false, errors: [{ path: '', message: `not valid JSON (${error.message})` }] };
	}
	const validate = ajvFor(root).getSchema(schemaName);
	if (!validate) return { ok: false, errors: [{ path: '', message: `no schema ${schemaName} in ${SCHEMAS_DIR}/` }] };
	validate(data);
	const errors = [
		...formatAjvErrors(validate.errors || []),
		...duplicateIds(data),
		...idMatchesFilename(root, rel, schemaName, data),
		...(TYPE_CHECKS[schemaName]?.(data, { root, rel: posix(rel) }) || []),
	];
	return { ok: errors.length === 0, errors };
}

// The id a file must carry when its registry row has idMatchesFilename: the
// file name without .json. For an example (docs/schemas/examples/<type>.<label>.<name>.json)
// it is <name>; an example without one (<type>.valid.json) isn't checked.
export function expectedIdFor(rel) {
	const file = posix(rel);
	const base = path.posix.basename(file, '.json');
	if (!file.startsWith(`${EXAMPLES_DIR}/`)) return base;
	const m = base.match(/^[a-z0-9-]+\.[a-z0-9-]+\.(.+)$/);
	return m ? m[1] : null;
}

function idMatchesFilename(root, rel, schemaName, data) {
	if (!readRegistry(root).some((t) => t.schema === schemaName && t.idMatchesFilename)) return [];
	const expected = expectedIdFor(rel);
	if (!expected || typeof data?.id !== 'string' || data.id === expected) return []; // a missing id is the schema's error
	return [{ path: 'id', message: `is "${data.id}" but the file is ${path.posix.basename(posix(rel))}: expected "${expected}" (the id is the file name without .json)` }];
}

// Compile every schema once, so a broken schema fails loudly. Returns error strings.
export function compileAll(root) {
	const problems = [];
	try {
		const ajv = ajvFor(root);
		for (const f of readdirSync(path.join(root, SCHEMAS_DIR)).filter((n) => n.endsWith('.schema.json'))) {
			try {
				ajv.getSchema(f);
			} catch (error) {
				problems.push(`${SCHEMAS_DIR}/${f}: ${error.message}`);
			}
		}
	} catch (error) {
		problems.push(`${SCHEMAS_DIR}: ${error.message}`);
	}
	return problems;
}

// JSON pointer (/items/1/type) → field path (items[1].type).
export function fieldPath(pointer, extra) {
	const parts = pointer.split('/').slice(1).map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));
	if (extra !== undefined) parts.push(String(extra));
	return parts.reduce((acc, p) => (/^\d+$/.test(p) ? `${acc}[${p}]` : acc ? `${acc}.${p}` : p), '');
}

function formatAjvErrors(errors) {
	const out = [];
	const seen = new Set();
	for (const e of errors) {
		if (e.keyword === 'if' || e.keyword === 'allOf' || e.keyword === 'propertyNames') continue; // the real error is reported on its own
		let where = e.instancePath;
		let extra;
		let message = e.message;
		if (e.propertyName !== undefined) {
			// Inside propertyNames: the error is about a key, not a value.
			extra = e.propertyName;
			message = `is not an allowed key (${e.message})`;
		} else if (e.keyword === 'required') {
			extra = e.params.missingProperty;
			message = 'is missing';
		} else if (e.keyword === 'additionalProperties' || e.keyword === 'unevaluatedProperties') {
			extra = e.params.additionalProperty ?? e.params.unevaluatedProperty;
			message = 'is not allowed here';
		} else if (e.keyword === 'enum') {
			message = `must be one of: ${e.params.allowedValues.map((v) => (v === null ? 'null' : v)).join(', ')}`;
		} else if (e.keyword === 'const') {
			message = `must be ${JSON.stringify(e.params.allowedValue)}`;
		}
		const entry = { path: fieldPath(where, extra) || '(top level)', message };
		const key = `${entry.path}|${entry.message}`;
		if (!seen.has(key)) {
			seen.add(key);
			out.push(entry);
		}
	}
	return out;
}

// Stable ids are never reused: an id may appear once per file.
function duplicateIds(data) {
	const first = new Map();
	const out = [];
	const walk = (node, ptr) => {
		if (Array.isArray(node)) node.forEach((v, i) => walk(v, `${ptr}/${i}`));
		else if (node && typeof node === 'object') {
			if (typeof node.id === 'string' && ptr) {
				const here = fieldPath(ptr, 'id');
				if (first.has(node.id)) out.push({ path: here, message: `"${node.id}" is already used at ${first.get(node.id)} (ids are never reused)` });
				else first.set(node.id, here);
			}
			for (const [k, v] of Object.entries(node)) walk(v, `${ptr}/${k}`);
		}
	};
	walk(data, '');
	return out;
}

// The copy files a schema plan's copy ids resolve against: the store, or for an
// example the valid figma-copy examples next to it (made-up nodes).
export function copyFilesFor(root, rel) {
	if (rel.startsWith(`${EXAMPLES_DIR}/`)) {
		const dir = path.join(root, EXAMPLES_DIR);
		return readdirSync(dir)
			.filter((f) => /^figma-copy\.valid.*\.json$/.test(f))
			.map((f) => `${EXAMPLES_DIR}/${f}`);
	}
	return null; // the store: docs/figma-cache/<key>/copy.json per id
}

// A copy id -> its string entry (or undefined), for a plan at `rel`: the example
// copy files for an example plan, else the store, one copy.json per node, read
// once. Shared by render-schema-plan and seed-copy so both resolve ids alike.
export function copyLookup(root, rel) {
	const exampleFiles = copyFilesFor(root, rel);
	const cache = new Map();
	return (id) => {
		const key = exampleFiles ? '*' : copyIdNodeKey(id);
		if (!cache.has(key)) cache.set(key, readCopyIndex(root, exampleFiles || [copyPath(key)]));
		return cache.get(key).get(id);
	};
}

// Every field in a list, nested `of` fields included: [{ field, where }].
function walkFields(fields, where, out = []) {
	(Array.isArray(fields) ? fields : []).forEach((f, i) => {
		const here = `${where}[${i}]`;
		out.push({ field: f, where: here });
		walkFields(f?.of, `${here}.of`, out);
	});
	return out;
}

// Cross-references per schema, beyond what JSON Schema can say. Each gets the
// data and { root, rel } (repo root, repo-relative file).
const TYPE_CHECKS = {
	// docs/figma-cache/<node>/copy.json (B6): id is the node's file key, every
	// string id is <id>-tNN.
	'figma-copy.schema.json': (copy) => {
		const out = [];
		if (typeof copy?.node === 'string' && typeof copy?.id === 'string') {
			try {
				if (nodeFileKey(copy.node) !== copy.id) out.push({ path: 'id', message: `is "${copy.id}" but node ${copy.node} has the file key "${nodeFileKey(copy.node)}"` });
			} catch {
				// a bad node id is the schema's error
			}
		}
		(Array.isArray(copy?.strings) ? copy.strings : []).forEach((s, i) => {
			if (typeof s?.id === 'string' && typeof copy?.id === 'string' && copyIdNodeKey(s.id) !== copy.id) {
				out.push({ path: `strings[${i}].id`, message: `"${s.id}" doesn't start with "${copy.id}-t"` });
			}
		});
		return out;
	},

	// docs/schema-plan.json (B6): every copy id exists in the store, and every
	// id reference names something in the plan.
	'schema-plan.schema.json': (plan, { root, rel }) => {
		const out = [];
		const pages = Array.isArray(plan?.pages) ? plan.pages : [];
		const shared = Array.isArray(plan?.sharedComponents) ? plan.sharedComponents : [];
		const collections = Array.isArray(plan?.collections) ? plan.collections : [];
		const settings = Array.isArray(plan?.settings) ? plan.settings : [];

		// Ids by kind, and every id at all (for `about`).
		const allIds = new Set();
		const seeAll = (node) => {
			if (Array.isArray(node)) node.forEach(seeAll);
			else if (node && typeof node === 'object') {
				if (typeof node.id === 'string') allIds.add(node.id);
				Object.values(node).forEach(seeAll);
			}
		};
		seeAll(plan);
		const pageIds = new Set(pages.map((p) => p?.id));
		const sectionIds = new Set(pages.flatMap((p) => (Array.isArray(p?.sections) ? p.sections : []).map((s) => s?.id)));
		const sharedIds = new Set(shared.map((c) => c?.id));
		const collectionIds = new Set(collections.map((c) => c?.id));

		const refs = (list, set, where, what) =>
			(Array.isArray(list) ? list : []).forEach((id, j) => {
				if (!set.has(id)) out.push({ path: `${where}[${j}]`, message: `"${id}" names no ${what}` });
			});

		// Every field, wherever it sits.
		const fields = [];
		pages.forEach((p, i) =>
			(Array.isArray(p?.sections) ? p.sections : []).forEach((s, j) => {
				walkFields(s?.fields, `pages[${i}].sections[${j}].fields`, fields);
				refs(s?.shared, sharedIds, `pages[${i}].sections[${j}].shared`, 'shared component');
			}),
		);
		collections.forEach((c, i) => walkFields(c?.fields, `collections[${i}].fields`, fields));
		settings.forEach((s, i) => walkFields(s?.fields, `settings[${i}].fields`, fields));

		// Copy ids against the store.
		const exampleFiles = copyFilesFor(root, rel);
		const index = exampleFiles ? readCopyIndex(root, exampleFiles) : null;
		const storeCache = new Map();
		const inStore = (id) => {
			if (index) return index.has(id) ? null : `isn't in the example copy files (${EXAMPLES_DIR}/figma-copy.valid*.json)`;
			const key = copyIdNodeKey(id);
			if (!key) return 'is not a copy id';
			if (!storeCache.has(key)) storeCache.set(key, existsSync(path.join(root, copyPath(key))) ? readCopyIndex(root, [copyPath(key)]) : null);
			const got = storeCache.get(key);
			if (!got) return `isn't in the store: ${copyPath(key)} doesn't exist (save the node's get_design_context, then npm run figma-copy)`;
			return got.has(id) ? null : `isn't in the store: ${copyPath(key)} has no such string (rerun npm run figma-copy, or the id is wrong)`;
		};
		for (const { field, where } of fields) {
			for (const k of ['ids', 'mobileIds']) {
				(Array.isArray(field?.copy?.[k]) ? field.copy[k] : []).forEach((id, j) => {
					const problem = typeof id === 'string' ? inStore(id) : null;
					if (problem) out.push({ path: `${where}.copy.${k}[${j}]`, message: `"${id}" ${problem}` });
				});
			}
			(Array.isArray(field?.imageNodes) ? field.imageNodes : []).forEach((n, j) => {
				const problem = typeof n?.altCopy === 'string' ? inStore(n.altCopy) : null;
				if (problem) out.push({ path: `${where}.imageNodes[${j}].altCopy`, message: `"${n.altCopy}" ${problem}` });
			});
		}

		pages.forEach((p, i) => refs(p?.collections, collectionIds, `pages[${i}].collections`, 'collection'));
		shared.forEach((c, i) => refs(c?.usedBy, sectionIds, `sharedComponents[${i}].usedBy`, 'section'));
		collections.forEach((c, i) => refs(c?.usedBy, pageIds, `collections[${i}].usedBy`, 'page'));
		for (const [listName, list] of [
			['decisions', plan?.decisions],
			['questions', plan?.questions],
		]) {
			(Array.isArray(list) ? list : []).forEach((d, i) => refs(d?.about, allIds, `${listName}[${i}].about`, 'id in the plan'));
		}
		(Array.isArray(plan?.decisions) ? plan.decisions : []).forEach((d, i) => {
			const keys = (Array.isArray(d?.options) ? d.options : []).map((o) => o?.key);
			const dup = keys.find((k, j) => keys.indexOf(k) !== j);
			if (dup) out.push({ path: `decisions[${i}].options`, message: `option key "${dup}" is used twice` });
			if (typeof d?.recommendation === 'string' && !keys.includes(d.recommendation)) {
				out.push({ path: `decisions[${i}].recommendation`, message: `"${d.recommendation}" is not one of the options (${keys.join(', ')})` });
			}
		});
		return out;
	},

	'change-plan.schema.json': (plan) => {
		const out = [];
		const items = Array.isArray(plan.items) ? plan.items : [];
		const risks = Array.isArray(plan.risks) ? plan.risks : [];
		const questions = Array.isArray(plan.questions) ? plan.questions : [];
		const itemIds = new Set(items.map((i) => i?.id));
		risks.forEach((r, i) => {
			if (r?.itemId && !itemIds.has(r.itemId)) out.push({ path: `risks[${i}].itemId`, message: `"${r.itemId}" names no item` });
		});
		questions.forEach((q, i) => {
			(Array.isArray(q?.itemIds) ? q.itemIds : []).forEach((id, j) => {
				if (!itemIds.has(id)) out.push({ path: `questions[${i}].itemIds[${j}]`, message: `"${id}" names no item` });
			});
		});
		items.forEach((item, i) => {
			if (typeof item?.noRisk !== 'boolean') return; // the schema reports it
			const named = risks.some((r) => r?.itemId === item.id);
			if (item.noRisk && named) out.push({ path: `items[${i}].noRisk`, message: `is true but a risk names ${item.id}` });
			if (!item.noRisk && !named) out.push({ path: `items[${i}].noRisk`, message: `is false but no risk names ${item.id} (add a risk, or set noRisk: true)` });
		});
		return out;
	},

	// docs/reviews/<date>-review-<scope>.json (B9): each finding's id starts with
	// its axis, its axis is listed and ran, each axis is listed once.
	'review.schema.json': (review) => {
		const out = [];
		const axes = Array.isArray(review?.axes) ? review.axes : [];
		const seen = new Set();
		axes.forEach((a, i) => {
			if (seen.has(a?.axis)) out.push({ path: `axes[${i}].axis`, message: `"${a.axis}" is listed twice` });
			seen.add(a?.axis);
		});
		(Array.isArray(review?.findings) ? review.findings : []).forEach((f, i) => {
			if (typeof f?.id === 'string' && typeof f?.axis === 'string' && !f.id.startsWith(`${f.axis}-`)) {
				out.push({ path: `findings[${i}].id`, message: `"${f.id}" doesn't start with its axis "${f.axis}-"` });
			}
			const axis = axes.find((a) => a?.axis === f?.axis);
			if (f?.axis && !axis) out.push({ path: `findings[${i}].axis`, message: `"${f.axis}" is not in axes` });
			else if (axis && axis.ran === false) out.push({ path: `findings[${i}].axis`, message: `"${f.axis}" has ran: false but a finding` });
		});
		return out;
	},

	// docs/figma.json (B2): section keys belong to their page and are unique,
	// no node is used twice (page frames and sections), shared names real pages.
	'figma.schema.json': (fig) => {
		const out = [];
		const pages = fig?.pages && typeof fig.pages === 'object' ? fig.pages : {};
		const nodes = new Map(); // node id -> first field path
		const seeNode = (id, where) => {
			if (!id) return;
			if (nodes.has(id)) out.push({ path: where, message: `points at ${id}, already used at ${nodes.get(id)} (each frame and section has its own node)` });
			else nodes.set(id, where);
		};
		const keys = new Map();
		for (const [key, value] of Object.entries(pages)) {
			const { desktop, mobile, sections } = pageParts(value);
			const base = typeof value === 'string' ? `pages.${key}` : `pages.${key}.desktop`;
			seeNode(nodeIdFromLink(desktop), base);
			seeNode(nodeIdFromLink(mobile), `pages.${key}.mobile`);
			const prefix = `-${pageFileKey(key)}-page-`;
			sections.forEach((s, i) => {
				const where = `pages.${key}.sections[${i}]`;
				if (typeof s?.key === 'string') {
					const m = s.key.match(new RegExp(`^[0-9]{2,}${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(.+)$`));
					if (!m) out.push({ path: `${where}.key`, message: `"${s.key}" doesn't belong to page ${key}: expected NN${prefix}<section>` });
					else if (RESERVED_SECTIONS.has(m[1])) out.push({ path: `${where}.key`, message: `section "${m[1]}" is reserved (collides with the schema's ${m[1]} field)` });
					if (keys.has(s.key)) out.push({ path: `${where}.key`, message: `"${s.key}" is already used at ${keys.get(s.key)}` });
					else keys.set(s.key, `${where}.key`);
				}
				seeNode(typeof s?.node === 'string' ? s.node : null, `${where}.node`);
				seeNode(typeof s?.mobileNode === 'string' ? s.mobileNode : null, `${where}.mobileNode`);
			});
		}
		const shared = fig?.shared && typeof fig.shared === 'object' ? fig.shared : {};
		for (const [name, list] of Object.entries(shared)) {
			(Array.isArray(list) ? list : []).forEach((ref, i) => {
				if (typeof ref?.page === 'string' && !(ref.page in pages)) out.push({ path: `shared.${name}[${i}].page`, message: `"${ref.page}" names no page in pages` });
			});
		}
		return out;
	},
};
