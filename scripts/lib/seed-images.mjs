// scripts/lib/seed-images.mjs
// Seed images from Figma (spec 16 B20): `npm run seed -- --images`. The image
// fields and their Figma layers come from docs/schema-plan.json (imageNodes);
// the image itself is downloaded once into docs/seed/images/ (gitignored),
// uploaded to Sanity and linked to its field. Fixed rules, no judgment:
//
// Targets (same files and ids as seed-copy, lib/seed-copy.mjs):
//   page (standalone / compound)  document <page.type>, path <group>.<field>
//   setting                       document <setting.type>, path <field>
//   collection                    document <type>-01, -02 ..., path <field>
//   detail pages                  nothing (their items are the collection's)
//   image                         imageNodes[0] (inside an array item: imageNodes[i])
//   images                        one item per image node: <field>[_key].image
//   object / cta                  nested, same rules
//   array with `of`               item i takes imageNodes[i] of each image child
// Array item _keys are the seed's own (keyFor), so they match what `npm run seed`
// wrote. Anything else (an image array inside an array item) is skipped and named.
//
// The URL (rule, never guessed): the saved get_design_context blocks of the
// section's node first, then every other get_design_context entry in the store.
// In a code block, image URLs are `const imgX = "https://..."`. The layer is the
// tag carrying data-node-id="<node>"; its segment runs from that tag to the next
// tag carrying a data-node-id. The segment must use exactly one image URL
// ({imgX}, ${imgX} or a literal src="https://..."). None or more than one is
// listed, never picked. Every URL must pass isFigmaAssetUrl (figma-asset's host
// check), and so must every redirect hop. Nothing else is a source: a URL from
// download_assets or get_screenshot is not accepted here.
//
// Safety:
//   - fill-empty: a field whose value already has an asset is kept (a client
//     upload is never replaced). An image array that already has items is
//     filled item by item (by _key); items it lacks are not added.
//   - a document that isn't in Sanity yet is skipped: run `npm run seed` first.
//   - no duplicate upload: one download per node; the file's sha1 is looked up in
//     Sanity (sanity.imageAsset sha1hash) and in the manifest before uploading.
//   - every downloaded file and uploaded asset is named placeholder-<node>.<ext>.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { STORE, contextDir, isFigmaAssetUrl, nodeFileKey } from './figma-store.mjs';
import { isCodeBlock } from './figma-copy.mjs';
import { seedFileFor } from './seed-copy.mjs';
import { keyFor } from './seed.mjs';

export const IMAGES_DIR = 'docs/seed/images';
export const MANIFEST = `${IMAGES_DIR}/manifest.json`;
export const placeholderName = (node, ext) => `placeholder-${nodeFileKey(node)}.${ext}`;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const MAX_REDIRECTS = 5;
const EXT_BY_TYPE = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg' };

// ── Paths ───────────────────────────────────────────────────────────────────
// A path is a list of segments: field names and { key } for an array item.
// toPatchPath: hero.gallery[_key=="ab12"].image (Sanity's patch path form).
export const toPatchPath = (segs) => segs.map((s, i) => (typeof s === 'string' ? `${i ? '.' : ''}${s}` : `[_key=="${s.key}"]`)).join('');
const dotted = (segs) => segs.filter((s) => typeof s === 'string').join('.');

export function valueAtSegs(doc, segs) {
	let v = doc;
	for (const s of segs) {
		if (v === undefined || v === null) return undefined;
		v = typeof s === 'string' ? v[s] : Array.isArray(v) ? v.find((it) => it?._key === s.key) : undefined;
	}
	return v;
}

// ── Targets from the plan ───────────────────────────────────────────────────
// Returns { targets, skipped }. target: { fieldId, docId, file, segs, node,
// section, kind: 'image' | 'images', arraySegs, index, count }.
export function imageTargets(plan) {
	const targets = [];
	const skipped = [];

	const walk = (fields, base, ctx, index = null) => {
		for (const f of fields || []) {
			const segs = [...base, f.name];
			if (f.type === 'image' && f.imageNodes) {
				const n = index === null ? f.imageNodes[0] : f.imageNodes[index];
				if (n) targets.push({ ...ctx, fieldId: f.id, segs, node: n.node, kind: 'image' });
			} else if (f.type === 'images' && f.imageNodes) {
				if (index !== null) {
					skipped.push({ fieldId: f.id, why: 'an image array inside an array item is not seeded: add those images in Studio' });
					continue;
				}
				f.imageNodes.forEach((n, i) => {
					const item = { key: keyFor(dotted(segs), i) };
					targets.push({ ...ctx, fieldId: f.id, segs: [...segs, item, 'image'], arraySegs: segs, index: i, count: f.imageNodes.length, node: n.node, kind: 'images' });
				});
			} else if ((f.type === 'object' || f.type === 'cta') && f.of) {
				walk(f.of, segs, ctx, index);
			} else if (f.type === 'array' && f.of) {
				if (index !== null) {
					if (hasImages(f.of)) skipped.push({ fieldId: f.id, why: 'an array inside an array item is not seeded: add those images in Studio' });
					continue;
				}
				const n = Math.max(0, ...f.of.map((c) => c.imageNodes?.length || 0));
				for (let i = 0; i < n; i++) walk(f.of, [...segs, { key: keyFor(dotted(segs), i) }], ctx, i);
			}
		}
	};

	for (const p of plan.pages || []) {
		if (p.query === 'detail') continue;
		for (const s of p.sections || []) walk(s.fields, [s.group], { docId: p.type, file: seedFileFor.page(p), section: s.node });
	}
	for (const s of plan.settings || []) walk(s.fields, [], { docId: s.type, file: seedFileFor.setting(s), section: null });
	for (const c of plan.collections || []) {
		const n = Math.max(0, ...(c.fields || []).map((f) => f.imageNodes?.length || 0));
		for (let i = 0; i < n; i++) {
			walk(c.fields, [], { docId: `${c.type}-${String(i + 1).padStart(2, '0')}`, file: seedFileFor.collection(c), section: null }, i);
		}
	}
	return { targets, skipped };
}

function hasImages(fields) {
	return (fields || []).some((f) => f.imageNodes?.length || hasImages(f.of));
}

// ── The URL for a node, from the saved get_design_context blocks ────────────
const CONST_RE = /\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*(["'`])(https?:\/\/[^"'`\s]+)\2/g;

// One code block -> { url } | { problem } | null (node not in this block).
export function findUrlInBlock(text, node) {
	const at = text.search(new RegExp(`data-node-id=(["'])${node.replace(/[.*+?^${}()|[\]\\;]/g, '\\$&')}\\1`));
	if (at === -1) return null;
	const start = text.lastIndexOf('<', at);
	const next = text.slice(at + 1).search(/data-node-id=/);
	const end = next === -1 ? text.length : text.lastIndexOf('<', at + 1 + next);
	const segment = text.slice(start, end > start ? end : text.length);

	const consts = new Map();
	for (const m of text.matchAll(CONST_RE)) consts.set(m[1], m[3]);
	const urls = new Set();
	for (const [name, url] of consts) {
		if (new RegExp(`(?:\\{|\\$\\{)\\s*${name.replace(/\$/g, '\\$')}\\s*\\}`).test(segment)) urls.add(url);
	}
	for (const m of segment.matchAll(/\bsrc=(["'])(https?:\/\/[^"'\s]+)\1/g)) urls.add(m[2]);
	if (urls.size === 1) return { url: [...urls][0] };
	if (urls.size === 0) return { problem: `layer ${node} uses no image URL (is it the image layer, or its frame? name the layer that holds the image)` };
	return { problem: `layer ${node} uses ${urls.size} image URLs (name the inner layer that holds the one image)` };
}

// Search the store. Returns { url, from } | { problem }.
export function findAssetUrl(root, node, sectionNode = null) {
	const entries = [];
	const storeDir = path.join(root, STORE);
	if (sectionNode) entries.push(nodeFileKey(sectionNode));
	if (existsSync(storeDir)) {
		for (const d of readdirSync(storeDir).sort()) if (!entries.includes(d)) entries.push(d);
	}
	let firstProblem = null;
	for (const key of entries) {
		const dir = contextDir(key);
		const metaFile = path.join(root, dir, 'meta.json');
		if (!existsSync(metaFile)) continue;
		let meta;
		try {
			meta = JSON.parse(readFileSync(metaFile, 'utf8'));
		} catch {
			continue;
		}
		if (meta.tool !== 'get_design_context') continue;
		const blocks = readdirSync(path.join(root, dir)).filter((f) => /^\d{2,}\.txt$/.test(f)).sort();
		for (const f of blocks) {
			const text = readFileSync(path.join(root, dir, f), 'utf8');
			if (!isCodeBlock(text)) continue;
			const r = findUrlInBlock(text, node);
			if (!r) continue;
			if (r.url) {
				if (!isFigmaAssetUrl(r.url)) return { problem: `refused: ${dir}/${f} gives layer ${node} a URL that is not a Figma asset URL (${r.url})`, refused: true };
				return { url: r.url, from: `${dir}/${f}` };
			}
			firstProblem ??= `${dir}/${f}: ${r.problem}`;
		}
	}
	return { problem: firstProblem || `layer ${node} is in no saved get_design_context entry: save the section's design context (figma-save), then rerun` };
}

// ── Manifest (docs/seed/images/manifest.json, gitignored) ───────────────────
// { "<node file key>": { node, file, sha1, url, downloadedAt, assets: { "<project>/<dataset>": assetId } } }
export function readManifest(root) {
	const file = path.join(root, MANIFEST);
	if (!existsSync(file)) return {};
	try {
		const m = JSON.parse(readFileSync(file, 'utf8'));
		return isObj(m) ? m : {};
	} catch {
		return {};
	}
}

// The local file for a node, when it was downloaded before and is still there.
export function localImage(root, manifest, node) {
	const entry = manifest[nodeFileKey(node)];
	if (!entry?.file || !existsSync(path.join(root, entry.file))) return null;
	const bytes = readFileSync(path.join(root, entry.file));
	return { ...entry, sha1: createHash('sha1').update(bytes).digest('hex'), bytes };
}

// ── Download through the Figma asset check ──────────────────────────────────
export async function downloadFigmaAsset(rawUrl, { fetchImpl = fetch } = {}) {
	if (!isFigmaAssetUrl(rawUrl)) throw new Error(`refused: not a Figma asset URL (${rawUrl})`);
	let url = new URL(rawUrl);
	let res;
	for (let hop = 0; ; hop++) {
		res = await fetchImpl(url, { redirect: 'manual' });
		if (res.status < 300 || res.status >= 400) break;
		const location = res.headers.get('location');
		if (!location) throw new Error(`HTTP ${res.status} with no Location`);
		if (hop >= MAX_REDIRECTS) throw new Error(`more than ${MAX_REDIRECTS} redirects`);
		url = new URL(location, url);
		if (!isFigmaAssetUrl(url)) throw new Error(`refused: redirected off the Figma asset host (to ${url.hostname})`);
	}
	if (!res.ok) {
		const hint = res.status === 403 || res.status === 404 ? ' The URL has probably expired (7 days): refresh the section (npm run figma-refresh), save its design context again, then rerun.' : '';
		throw new Error(`HTTP ${res.status}.${hint}`);
	}
	const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
	const ext = EXT_BY_TYPE[type];
	if (!ext) throw new Error(`not an image (content-type ${type || 'none'})`);
	const bytes = Buffer.from(await res.arrayBuffer());
	if (!bytes.length) throw new Error('the download is empty');
	return { bytes, ext, type, sha1: createHash('sha1').update(bytes).digest('hex') };
}

// ── Plan ────────────────────────────────────────────────────────────────────
// existingById: Map _id -> document (published and drafts.<id>), or null offline
// (every document then counts as there with empty fields). Returns
// { link: [target + { docIds }], kept, skipped, nodes: [node] } — nodes is each
// distinct node a link needs, in order.
export function planImageLinks(targets, existingById) {
	const link = [];
	const kept = [];
	const skipped = [];
	for (const t of targets) {
		if (!existingById) {
			link.push({ ...t, docIds: [t.docId] });
			continue;
		}
		const published = existingById.get(t.docId);
		if (!published) {
			skipped.push({ ...t, why: `document ${t.docId} isn't in Sanity yet: run npm run seed first` });
			continue;
		}
		const docIds = [];
		let keptOne = false;
		let missingItem = false;
		for (const id of [t.docId, `drafts.${t.docId}`]) {
			const doc = existingById.get(id);
			if (!doc) continue;
			const value = valueAtSegs(doc, t.segs);
			if (value?.asset) {
				keptOne = true;
				continue;
			}
			if (t.kind === 'images' && value === undefined) {
				const arr = valueAtSegs(doc, t.arraySegs);
				if (Array.isArray(arr) && arr.length) {
					missingItem = true;
					continue;
				}
			}
			docIds.push(id);
		}
		if (docIds.length) link.push({ ...t, docIds });
		else if (keptOne) kept.push(t);
		else if (missingItem) skipped.push({ ...t, why: `item ${t.index + 1} isn't in ${t.docId}'s ${dotted(t.arraySegs)}: the array is the client's now, add it in Studio` });
	}
	const nodes = [...new Set(link.map((t) => t.node))];
	return { link, kept, skipped, nodes };
}

// The mutations for one document: the image value merged into what's there
// (alt and other keys kept). An image array that is empty or missing is set
// whole: every planned item in plan order with the seed's _keys.
export function buildImageMutations(doc, docId, links) {
	const set = {};
	const wholeArrays = new Map();
	for (const l of links) {
		const image = { _type: 'image', asset: { _type: 'reference', _ref: l.assetId } };
		if (l.kind === 'images') {
			const arr = doc ? valueAtSegs(doc, l.arraySegs) : undefined;
			if (!Array.isArray(arr) || !arr.length) {
				const key = toPatchPath(l.arraySegs);
				if (!wholeArrays.has(key)) wholeArrays.set(key, []);
				wholeArrays.get(key)[l.index] = { _key: l.segs[l.segs.length - 2].key, image };
				continue;
			}
		}
		const existing = doc ? valueAtSegs(doc, l.segs) : undefined;
		set[toPatchPath(l.segs)] = { ...(isObj(existing) ? existing : {}), ...image };
	}
	for (const [key, items] of wholeArrays) set[key] = items.filter(Boolean);
	return Object.keys(set).length ? [{ patch: { id: docId, ...(doc?._rev ? { ifRevisionID: doc._rev } : {}), set } }] : [];
}

// ── Run ─────────────────────────────────────────────────────────────────────
// client: null offline. dryRun: list only (no download, no upload, no write).
// io: { download(url) -> { bytes, ext, sha1 }, save(node, file) } for real runs;
// injected so the plan can be tested with stubs. target: '<project>/<dataset>'.
// Returns { link, kept, skipped, refused, nodes: [{ node, step, ... }], written }.
export async function runImages({ root, plan, client, dryRun = true, target = 'offline', io = {} }) {
	const { targets, skipped: notSeeded } = imageTargets(plan);
	let existingById = null;
	if (client && targets.length) {
		const ids = [...new Set(targets.flatMap((t) => [t.docId, `drafts.${t.docId}`]))];
		existingById = new Map((await client.fetchDocs(ids)).map((d) => [d._id, d]));
	}
	const planned = planImageLinks(targets, existingById);
	const manifest = readManifest(root);
	const skipped = [...notSeeded, ...planned.skipped];
	const refused = [];
	const nodes = [];
	const assetByNode = new Map();
	const assetBySha = new Map();

	for (const node of planned.nodes) {
		const t = planned.link.find((l) => l.node === node);
		const step = { node, fields: planned.link.filter((l) => l.node === node).map((l) => `${l.docId}:${toPatchPath(l.segs)}`) };
		nodes.push(step);
		let local = localImage(root, manifest, node);
		if (local) step.download = { status: 'have', file: local.file };
		else {
			const found = findAssetUrl(root, node, t.section);
			if (!found.url) {
				(found.refused ? refused : skipped).push({ node, fieldId: t.fieldId, why: found.problem });
				step.blocked = true;
				continue;
			}
			step.download = { status: dryRun ? 'would' : 'done', from: found.from, file: `${IMAGES_DIR}/${placeholderName(node, '<ext>')}` };
			if (!dryRun) {
				let got;
				try {
					got = await io.download(found.url);
				} catch (e) {
					const why = `download failed: ${e.message}`;
					(/^refused/.test(e.message) ? refused : skipped).push({ node, fieldId: t.fieldId, why });
					step.blocked = true;
					continue;
				}
				const file = `${IMAGES_DIR}/${placeholderName(node, got.ext)}`;
				io.save(file, got.bytes);
				manifest[nodeFileKey(node)] = { node, file, sha1: got.sha1, url: found.url, downloadedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'), assets: {} };
				local = { ...manifest[nodeFileKey(node)], bytes: got.bytes, ext: got.ext };
				step.download.file = file;
			}
		}

		// Upload, unless this file (by sha1) is already in Sanity or uploaded this run.
		// Online, Sanity is asked by sha1 below (the manifest could be stale). Offline,
		// the manifest is all there is: an upload recorded for any dataset counts.
		const recorded = (m) => Object.values(m.assets || {})[0];
		const known = local && (assetBySha.get(local.sha1) || (!client && recorded(Object.values(manifest).find((m) => m.sha1 === local.sha1 && recorded(m)) || {})));
		if (known) {
			step.upload = { status: 'have', assetId: known };
			assetByNode.set(node, known);
			continue;
		}
		if (local && client) {
			const found = await client.findImageBySha1(local.sha1);
			if (found) {
				step.upload = { status: 'have', assetId: found };
				assetByNode.set(node, found);
				assetBySha.set(local.sha1, found);
				manifest[nodeFileKey(node)].assets = { ...manifest[nodeFileKey(node)].assets, [target]: found };
				continue;
			}
		}
		if (dryRun) {
			step.upload = { status: 'would', note: local ? '' : 'unless Sanity already has the same file' };
			continue;
		}
		const ext = local.ext || path.extname(local.file).slice(1);
		const assetId = await client.uploadImage(local.bytes, { filename: placeholderName(node, ext), contentType: Object.keys(EXT_BY_TYPE).find((k) => EXT_BY_TYPE[k] === ext) });
		step.upload = { status: 'done', assetId };
		assetByNode.set(node, assetId);
		assetBySha.set(local.sha1, assetId);
		manifest[nodeFileKey(node)].assets = { ...manifest[nodeFileKey(node)].assets, [target]: assetId };
	}

	const link = planned.link.filter((l) => !nodes.find((n) => n.node === l.node)?.blocked);
	let written = 0;
	if (!dryRun) {
		for (const docId of [...new Set(link.flatMap((l) => l.docIds))]) {
			const doc = existingById?.get(docId) || null;
			const links = link.filter((l) => l.docIds.includes(docId)).map((l) => ({ ...l, assetId: assetByNode.get(l.node) }));
			const muts = buildImageMutations(doc, docId, links);
			if (muts.length) {
				await client.mutate(muts);
				written++;
			}
		}
		io.saveManifest?.(manifest);
	}
	return { link, kept: planned.kept, skipped, refused, nodes, written, manifest };
}
