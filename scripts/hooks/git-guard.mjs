#!/usr/bin/env node
// PreToolUse hook (Bash|PowerShell): blocks the git commands Jordan runs himself
// (decision 0007): push, reset --hard, clean -f, branch -D (or -d --force),
// checkout . and restore . (any whole-tree pathspec), whatever the command shape:
// `git -C <dir> push`, chained (; && || | &), inside $( ), backticks, `bash -c`,
// `powershell -Command`, `cmd /c`, extra spaces, quotes, flags, a full path to
// git.exe. The deny rules in .claude/settings.json stay as a second layer.
//
// Quoted text is an argument, not a command: `git commit -m "never git push"`
// and heredoc commit messages pass. Quoted text given to a shell (bash -c,
// powershell -Command, eval, iex) is scanned as a command.
//
// Wired in .claude/settings.json. Bad input or a crash exits 0 without a
// decision (the deny rules still apply): this hook must never break a session.
//
// Run it by hand: echo '{"tool_name":"Bash","tool_input":{"command":"git push"}}' | node scripts/hooks/git-guard.mjs

import { readFileSync } from 'node:fs';

// Commands whose arguments are themselves command text. Wrappers (sudo, env,
// xargs, Start-Process, wsl) need no entry: git is found anywhere in a command.
const RUNNERS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'cmd', 'powershell', 'pwsh', 'eval', 'iex', 'invoke-expression']);
const PS_RUNNERS = new Set(['powershell', 'pwsh', 'iex', 'invoke-expression', 'cmd']);
// git options that take the next word as their value
const GIT_VALUE_OPTS = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--config-env', '--super-prefix', '--exec-path', '--list-cmds']);
// pathspecs that cover the whole tree
const WHOLE_TREE = new Set(['.', './', '.\\', ':/', ':/*', ':/.', '*', ':(top)']);
const MAX_DEPTH = 6;

const DISCARD = 'it throws away uncommitted work that cannot be recovered';

function rule(sub, args) {
	const flags = args.filter((a) => a.startsWith('-'));
	const shortHas = (ch) => flags.some((f) => /^-[a-zA-Z]+$/.test(f) && f.includes(ch));
	const longHas = (name) => flags.some((f) => f === name || f.startsWith(`${name}=`));
	const paths = args.filter((a) => !a.startsWith('-'));

	switch (sub) {
		case 'push':
			return { what: 'git push', why: 'pushing publishes the branch and Vercel deploys on push' };
		case 'reset':
			if (longHas('--hard')) return { what: 'git reset --hard', why: DISCARD };
			return null;
		case 'clean':
			if (shortHas('f') || longHas('--force')) return { what: 'git clean -f', why: 'it deletes untracked files for good' };
			return null;
		case 'branch': {
			const del = shortHas('d') || longHas('--delete');
			if (shortHas('D') || (del && (shortHas('f') || longHas('--force')))) {
				return { what: 'git branch -D', why: 'it deletes a branch even when its commits are not merged anywhere' };
			}
			return null;
		}
		case 'checkout':
			if (paths.some((p) => WHOLE_TREE.has(p))) return { what: 'git checkout .', why: DISCARD };
			return null;
		case 'restore':
			if (paths.some((p) => WHOLE_TREE.has(p))) return { what: 'git restore .', why: DISCARD };
			return null;
		default:
			return null;
	}
}

// Remove heredoc bodies (bash): a commit message is text, not commands. A body
// fed to a shell (`bash <<EOF`) is kept as its own command text.
function stripHeredocs(src, extra) {
	const lines = src.split('\n');
	const out = [];
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		out.push(line);
		const docs = [...line.matchAll(/(?<!<)<<(?!<)-?\s*(['"]?)([A-Za-z_][\w-]*)\1/g)];
		if (!docs.length) continue;
		const before = line.slice(0, docs[0].index);
		const feedsShell = lexSegments(before, 'bash').some((seg) => seg.some((w) => RUNNERS.has(base(w))));
		for (const m of docs) {
			const end = m[2];
			const body = [];
			while (i + 1 < lines.length && lines[i + 1].replace(/^\t+/, '') !== end) body.push(lines[++i]);
			if (i + 1 < lines.length) i++;
			if (feedsShell) extra.push(body.join('\n'));
		}
	}
	return out.join('\n');
}

// Pull out every $( ... ) (both shells, also inside double quotes) and, for
// bash, every `...`: they run as commands of their own.
function substitutions(src, shell) {
	const found = [];
	for (let i = 0; i < src.length; i++) {
		if (src[i] === '$' && src[i + 1] === '(') {
			let depth = 0;
			let j = i + 1;
			for (; j < src.length; j++) {
				if (src[j] === '(') depth++;
				else if (src[j] === ')' && --depth === 0) break;
			}
			found.push(src.slice(i + 2, j));
		} else if (shell === 'bash' && src[i] === '`' && src[i - 1] !== '\\') {
			const j = src.indexOf('`', i + 1);
			if (j < 0) break;
			found.push(src.slice(i + 1, j));
			i = j;
		}
	}
	return found;
}

// A small shell lexer: returns segments (one per simple command), each a list
// of word values with quotes removed. Never throws.
function lexSegments(src, shell) {
	const ps = shell === 'ps';
	const segments = [];
	let words = [];
	let word = '';
	let inWord = false;
	const endWord = () => {
		if (inWord) words.push(word);
		word = '';
		inWord = false;
	};
	const endSegment = () => {
		endWord();
		if (words.length) segments.push(words);
		words = [];
	};

	for (let i = 0; i < src.length; i++) {
		const ch = src[i];
		if (ps && ch === '@' && (src[i + 1] === "'" || src[i + 1] === '"') && /\r?\n/.test(src.slice(i + 2, i + 4))) {
			const close = `\n${src[i + 1]}@`;
			const j = src.indexOf(close, i + 2);
			const stop = j < 0 ? src.length : j;
			word += src.slice(i + 2, stop).replace(/^\r?\n/, '');
			inWord = true;
			i = j < 0 ? src.length : j + close.length - 1;
		} else if (ch === "'") {
			let j = i + 1;
			let val = '';
			for (; j < src.length; j++) {
				if (src[j] === "'") {
					if (ps && src[j + 1] === "'") { val += "'"; j++; continue; }
					break;
				}
				val += src[j];
			}
			word += val;
			inWord = true;
			i = j;
		} else if (ch === '"') {
			let j = i + 1;
			let val = '';
			for (; j < src.length && src[j] !== '"'; j++) {
				if ((ps ? src[j] === '`' : src[j] === '\\') && j + 1 < src.length) j++;
				val += src[j];
			}
			word += val;
			inWord = true;
			i = j;
		} else if (!ps && ch === '\\' && i + 1 < src.length) {
			if (src[i + 1] !== '\n') { word += src[i + 1]; inWord = true; }
			i++;
		} else if (ps && ch === '`' && i + 1 < src.length) {
			if (src[i + 1] !== '\n' && src[i + 1] !== '\r') { word += src[i + 1]; inWord = true; }
			i++;
		} else if (';&|\n()`{}'.includes(ch) || (ch === '$' && src[i + 1] === '(')) {
			endSegment();
		} else if (/\s/.test(ch)) {
			endWord();
		} else {
			word += ch;
			inWord = true;
		}
	}
	endSegment();
	return segments;
}

// "C:\Program Files\Git\cmd\git.exe" -> "git"
function base(w) {
	return w.split(/[\\/]/).pop().toLowerCase().replace(/\.(exe|cmd|bat)$/, '');
}

function checkSegment(words, depth) {
	const g = words.findIndex((w) => base(w) === 'git');
	if (g >= 0) {
		let k = g + 1;
		while (k < words.length && words[k].startsWith('-')) {
			k += GIT_VALUE_OPTS.has(words[k]) ? 2 : 1;
		}
		if (k < words.length) {
			const hit = rule(words[k].toLowerCase(), words.slice(k + 1));
			if (hit) return hit;
		}
	}
	const r = words.findIndex((w) => RUNNERS.has(base(w)));
	if (r >= 0 && r < words.length - 1) {
		const inner = PS_RUNNERS.has(base(words[r])) ? 'ps' : 'bash';
		return scan(words.slice(r + 1).join(' '), inner, depth + 1);
	}
	return null;
}

function scan(src, shell, depth = 0) {
	if (!src || depth > MAX_DEPTH) return null;
	const extra = [];
	const text = shell === 'bash' ? stripHeredocs(src, extra) : src;
	for (const seg of lexSegments(text, shell)) {
		const hit = checkSegment(seg, depth);
		if (hit) return hit;
	}
	for (const sub of [...substitutions(text, shell), ...extra]) {
		const hit = scan(sub, shell, depth + 1);
		if (hit) return hit;
	}
	return null;
}

function main() {
	let input;
	try {
		input = JSON.parse(readFileSync(0, 'utf8'));
	} catch {
		return;
	}
	const command = input?.tool_input?.command;
	if (typeof command !== 'string' || !command.trim()) return;
	const shell = input?.tool_name === 'PowerShell' ? 'ps' : 'bash';

	const hit = scan(command, shell);
	if (!hit) return;
	const reason =
		`Blocked by the git guardrail (scripts/hooks/git-guard.mjs): this command runs ${hit.what}, and ${hit.why}. ` +
		'Jordan runs this himself (decision 0007). Do not retry it in another form: tell Jordan the exact command and why, and let him run it.';
	process.stdout.write(
		JSON.stringify({
			hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
		}),
	);
}

try {
	main();
} catch {
	// Never break a session: the deny rules still apply.
}
// exitCode, not process.exit(): exit() can cut off piped stdout before it flushes.
process.exitCode = 0;
