#!/usr/bin/env node
// PostToolUse hook (Edit|Write): runs ESLint --fix on the one file Claude just
// edited, then hands any remaining ESLint *errors* back to Claude as context so
// they get fixed right away. Warnings are ignored. Nothing is ever blocked.
//
// Wired in .claude/settings.json. Any failure (no ESLint, crash, timeout, bad
// input) exits 0 silently: this hook must never break a session.
//
// Run it by hand: echo '{"tool_input":{"file_path":"<abs path>"}}' | node scripts/hooks/lint-edited.mjs

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const EXTENSIONS = new Set(['.js', '.mjs', '.jsx']);
const SKIP_DIRS = new Set(['node_modules', '.next', 'public']);
const MAX_MESSAGES = 20;

function main() {
	let input;
	try {
		input = JSON.parse(readFileSync(0, 'utf8'));
	} catch {
		return;
	}

	const filePath = input?.tool_input?.file_path;
	if (typeof filePath !== 'string' || !filePath) return;
	if (!EXTENSIONS.has(path.extname(filePath).toLowerCase())) return;

	const abs = path.resolve(ROOT, filePath);
	const rel = path.relative(ROOT, abs);
	if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return;
	if (rel.split(path.sep).some((part) => SKIP_DIRS.has(part))) return;
	if (!existsSync(abs)) return;

	// ESLint 9 needs Node 18.18+. Claude Code runs hooks on the system Node, which
	// can be older than the shell's nvm Node: say so instead of failing silently.
	const [major, minor] = process.versions.node.split('.').map(Number);
	if (major < 18 || (major === 18 && minor < 18)) {
		report(`lint hook skipped: running on Node ${process.version} (needs 18.18+)`);
		return;
	}

	const eslintBin = path.join(ROOT, 'node_modules', 'eslint', 'bin', 'eslint.js');
	if (!existsSync(eslintBin)) return;

	const run = spawnSync(
		process.execPath,
		[eslintBin, '--fix', '--format', 'json', '--no-warn-ignored', rel],
		{ cwd: ROOT, encoding: 'utf8', timeout: 20_000, maxBuffer: 10 * 1024 * 1024, windowsHide: true },
	);
	if (run.error || !run.stdout) return;

	const results = JSON.parse(run.stdout);
	const shown = rel.split(path.sep).join('/');
	const errors = [];
	for (const result of results) {
		for (const m of result.messages || []) {
			if (m.severity !== 2) continue;
			errors.push(`${shown}:${m.line ?? 0} ${m.ruleId || 'parse'} ${m.message}`);
		}
	}
	if (!errors.length) return;

	const extra = errors.length > MAX_MESSAGES ? `\n(+${errors.length - MAX_MESSAGES} more)` : '';
	report(`ESLint: ${errors.slice(0, MAX_MESSAGES).join('\nESLint: ')}${extra}`);
}

function report(additionalContext) {
	process.stdout.write(
		JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext } }),
	);
}

try {
	main();
} catch {
	// Silent by design.
}
// exitCode, not process.exit(): exit() can cut off piped stdout before it flushes.
process.exitCode = 0;
