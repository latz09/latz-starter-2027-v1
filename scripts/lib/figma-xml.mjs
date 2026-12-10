// scripts/lib/figma-xml.mjs
// Parses a saved get_metadata result (spec 16 B3). The MCP returns one XML tree
// (<frame>, <canvas>, <symbol>, <text>... with id, name, x, y, width, height and
// sometimes more attributes), and may add plain text around it: a
// "Currently selected nodes:" block before, a tool note after. Both are kept.
//
//   parseMetadata(text) -> { before, root, after, closed }
//   node: { type, attrs: { [name]: value as written, entities decoded }, children }
// closed is false when the root never closes (a cut result); error says where.
// Never throws: a cut result still renders what it holds.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export const decodeEntities = (s) =>
	s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e) => {
		if (e[0] !== '#') return ENTITIES[e.toLowerCase()];
		return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
	});

const TAG = /<(\/?)([a-zA-Z][\w-]*)((?:\s+[\w:-]+\s*=\s*"[^"]*")*)\s*(\/?)>/y;
const ATTR = /([\w:-]+)\s*=\s*"([^"]*)"/g;

export function parseMetadata(text) {
	const start = text.search(/<[a-zA-Z]/);
	if (start < 0) return { before: text, root: null, after: '', closed: false };
	const before = text.slice(0, start);
	const stack = [];
	let root = null;
	let i = start;
	// Anything unexpected inside the tree ends the parse there: the tree so far is
	// kept, the rest goes to `after`, and closed stays false with the reason.
	const stop = (at, error) => ({ before, root, after: text.slice(at), closed: false, error });
	while (i < text.length) {
		const lt = text.indexOf('<', i);
		const gap = text.slice(i, lt < 0 ? text.length : lt);
		if (gap.trim()) return stop(i, `text inside the XML at offset ${i}`);
		if (lt < 0) break;
		TAG.lastIndex = lt;
		const m = TAG.exec(text);
		if (!m) return stop(lt, `not a complete tag at offset ${lt}`);
		i = TAG.lastIndex;
		const [, close, type, attrText, self] = m;
		if (close) {
			const open = stack.pop();
			if (!open || open.type !== type) return stop(lt, `</${type}> at offset ${lt} closes ${open ? `<${open.type}>` : 'nothing'}`);
			if (stack.length === 0) return { before, root, after: text.slice(i), closed: true };
			continue;
		}
		const attrs = {};
		for (const a of attrText.matchAll(ATTR)) attrs[a[1]] = decodeEntities(a[2]);
		const node = { type, attrs, children: [] };
		if (stack.length) stack.at(-1).children.push(node);
		else root = node;
		if (self) {
			if (stack.length === 0) return { before, root, after: text.slice(i), closed: true };
		} else stack.push(node);
	}
	return { before, root, after: '', closed: false, error: 'the root never closes' };
}
