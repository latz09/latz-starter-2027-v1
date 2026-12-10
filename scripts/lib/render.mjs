// scripts/lib/render.mjs
// Shared helpers for the render scripts (scripts/render-*.mjs, decision 0030).
// A render script reads one JSON file (the only source) and writes its views:
// markdown for Claude, HTML for people. Every generated file starts with the
// same header, so nobody edits a view by hand and Claude knows to edit the JSON.
//
//   import { writeGenerated } from './lib/render.mjs';
//   writeGenerated(ROOT, 'docs/changes/2026-01-15-x.md', body, {
//   	source: 'docs/changes/2026-01-15-x.json', command: 'npm run render-change -- 2026-01-15-x' });

import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

// The fixed first words of every header. isGenerated() looks for them.
export const GENERATED_MARK = 'GENERATED, edit the JSON';

// The header text for a view of `source`, remade by `command`. `change` says what
// to do instead of editing the view (a view of a saved Figma result says to
// refresh, since that source is never edited either).
export function generatedHeader({ source, command, change = 'change the JSON and rerun' }) {
	return `${GENERATED_MARK}: this file is made from ${source} by \`${command}\`. Edits here are overwritten; ${change}.`;
}

// The header as a comment in the view's own format (both md and html use <!-- -->).
export function headerComment(format, meta) {
	if (format !== 'md' && format !== 'html') throw new Error(`unknown view format: ${format}`);
	return `<!-- ${generatedHeader(meta)} -->`;
}

// Write a view with its header. HTML: the comment goes after <!doctype html> when
// the body starts with one (the doctype must stay first). Creates the folder.
export function writeGenerated(root, rel, body, meta) {
	const format = path.extname(rel).slice(1) === 'html' ? 'html' : 'md';
	const header = headerComment(format, meta);
	const doctype = format === 'html' && body.match(/^<!doctype html>\s*/i);
	const text = doctype ? `${doctype[0].trimEnd()}\n${header}\n${body.slice(doctype[0].length)}` : `${header}\n\n${body}`;
	const file = path.join(root, rel);
	mkdirSync(path.dirname(file), { recursive: true });
	writeFileSync(file, text.endsWith('\n') ? text : `${text}\n`);
}

// True when a file carries the generated header in its first lines.
export function isGenerated(root, rel) {
	const file = path.join(root, rel);
	if (!existsSync(file)) return false;
	return readFileSync(file, 'utf8').split('\n', 3).some((line) => line.includes(GENERATED_MARK));
}

// Escape text for HTML views (every CMS or client string goes through this).
export const escapeHtml = (s) =>
	String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
