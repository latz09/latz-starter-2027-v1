// scripts/lib/handbook.mjs
// Keeps HANDBOOK.html from going stale: lists every skill folder in
// .claude/skills/ and every npm script in package.json that the handbook
// doesn't mention. Read-only. bump-version.mjs prints the result as a warning.
//
// "Mentioned" means, in the raw HTML:
//   skill <name>    -> "/<name>"                  (e.g. /theme)
//   script <name>   -> "npm run <name>", or "npm <name>" (npm start), or, for
//                      lifecycle scripts (pre*/post*), the bare name (postbuild)

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Not followed by another name character, so "npm run dev" isn't satisfied by "npm run dev-x".
const END = '(?![\\w:-])';

// Returns { missing: string[] }, or { missing: null } when there is no HANDBOOK.html.
export function handbookGaps(root) {
	const file = path.join(root, 'HANDBOOK.html');
	if (!existsSync(file)) return { missing: null };
	const html = readFileSync(file, 'utf8');
	const missing = [];

	const skillsDir = path.join(root, '.claude', 'skills');
	const skills = existsSync(skillsDir)
		? readdirSync(skillsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
		: [];
	for (const name of skills) {
		if (!new RegExp(`/${esc(name)}${END}`).test(html)) missing.push(`/${name}`);
	}

	const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
	for (const name of Object.keys(pkg.scripts || {})) {
		const forms = [`npm run ${esc(name)}${END}`, `npm ${esc(name)}${END}`];
		if (/^(pre|post)/.test(name)) forms.push(`\\b${esc(name)}\\b`);
		if (!forms.some((f) => new RegExp(f).test(html))) missing.push(`npm run ${name}`);
	}

	return { missing };
}
