// scripts/figma-asset.mjs
// Downloads one Figma MCP asset (an image or SVG URL from get_design_context or
// download_assets) into public/. Replaces curl, so asset downloads never prompt.
//
//   npm run figma-asset -- <url> <path> [--force]
//   npm run figma-asset -- https://www.figma.com/api/mcp/asset/<id>/<file>.svg public/images/logo.svg
//
// Refuses: any URL that is not https://www.figma.com/api/mcp/asset/...,
// any path outside public/, and an existing file unless --force is passed.
// The asset URLs are temporary (Figma says 7 days): download them promptly.

import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs, ok, info, fail } from './lib/args.mjs';

// Host and path taken from a real get_design_context result (Dec 9, 2026):
// https://www.figma.com/api/mcp/asset/<uuid>/<hash>.<ext>
const ASSET_HOST = 'www.figma.com';
const ASSET_PATH_PREFIX = '/api/mcp/asset/';

const args = parseArgs(process.argv.slice(2));
const [rawUrl, rawDest] = args._;
const force = Boolean(args.force);

if (!rawUrl || !rawDest || args._.length > 2) {
	fail('Usage: npm run figma-asset -- <figma asset url> <path under public/> [--force]');
}

// ── URL: Figma MCP assets only ───────────────────────────────────────────────
let url;
try {
	url = new URL(rawUrl);
} catch {
	fail(`Not a URL: ${rawUrl}`);
}
if (url.protocol !== 'https:' || url.hostname !== ASSET_HOST || !url.pathname.startsWith(ASSET_PATH_PREFIX)) {
	fail(`Not a Figma asset URL: ${rawUrl}\n  Only https://${ASSET_HOST}${ASSET_PATH_PREFIX}... is accepted.`);
}

// ── Path: inside public/ only ────────────────────────────────────────────────
const root = process.cwd();
const publicDir = path.join(root, 'public');
const dest = path.resolve(root, rawDest);
const rel = path.relative(publicDir, dest);
if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
	fail(`Refusing to write outside public/: ${rawDest}`);
}
if (existsSync(dest)) {
	if (statSync(dest).isDirectory()) fail(`${rawDest} is a folder. Give a file path, e.g. ${rawDest}/logo.svg`);
	if (!force) fail(`${rawDest} already exists. Pass --force to overwrite it.`);
}

// ── Download ─────────────────────────────────────────────────────────────────
let res;
try {
	res = await fetch(url);
} catch (err) {
	fail(`Download failed: ${err.message}`);
}
if (!res.ok) {
	const hint = res.status === 404 || res.status === 403 ? ' The URL may have expired: get a fresh one from Figma.' : '';
	fail(`Download failed: HTTP ${res.status}.${hint}`);
}
const bytes = Buffer.from(await res.arrayBuffer());
if (bytes.length === 0) fail('Download returned 0 bytes. Nothing written.');

mkdirSync(path.dirname(dest), { recursive: true });
writeFileSync(dest, bytes);

const shown = path.relative(root, dest).split(path.sep).join('/');
ok(`${shown}  ${bytes.length.toLocaleString('en-US')} bytes written`);
info(`content-type: ${res.headers.get('content-type') || 'unknown'}`);
