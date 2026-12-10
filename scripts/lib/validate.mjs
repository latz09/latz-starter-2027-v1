// scripts/lib/validate.mjs
// Shape checks for the project's JSON files (decision 0030, spec 16 B22).
// Schemas are standard JSON Schema draft 2020-12 in docs/schemas/ (the Portal
// imports them unchanged); docs/schemas/index.json maps file globs to them.
// Used by scripts/validate-json.mjs (npm run validate) and scripts/check.mjs.
//
// Every error names the file and the field path (`items[1].type`). Besides the
// schema, two checks JSON Schema can't express: ids unique within a file, and
// per-type cross-references (TYPE_CHECKS below).

import { readFileSync, readdirSync, existsSync, globSync } from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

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
	const errors = [...formatAjvErrors(validate.errors || []), ...duplicateIds(data), ...(TYPE_CHECKS[schemaName]?.(data) || [])];
	return { ok: errors.length === 0, errors };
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
		if (e.keyword === 'if' || e.keyword === 'allOf') continue; // the real error is reported on its own
		let where = e.instancePath;
		let extra;
		let message = e.message;
		if (e.keyword === 'required') {
			extra = e.params.missingProperty;
			message = 'is missing';
		} else if (e.keyword === 'additionalProperties' || e.keyword === 'unevaluatedProperties') {
			extra = e.params.additionalProperty ?? e.params.unevaluatedProperty;
			message = 'is not allowed here';
		} else if (e.keyword === 'enum') {
			message = `must be one of: ${e.params.allowedValues.join(', ')}`;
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

// Cross-references per schema, beyond what JSON Schema can say.
const TYPE_CHECKS = {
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
};
