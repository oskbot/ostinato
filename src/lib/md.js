/*
  Markdown pages, read at build time (vite.config.js's markdownPages plugin turns
  each .md into the source of a Svelte component with this file's help) and by
  +page.server.js (the "on this page" outline, from the raw file).
*/

/** frontmatter between the leading --- lines: flat `key: "value"` or `key: true/false/bare`.
    { metadata, body }; body is the rest of the file, unchanged. */
export const parseFrontmatter = (src) => {
	const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
	if (!m) return { metadata: {}, body: src };
	const metadata = {};
	for (const line of m[1].split("\n")) {
		const kv = line.match(/^(\w+):\s*(.*)$/);
		if (!kv) continue;
		const [, k, raw] = kv;
		const v = raw.trim();
		metadata[k] = /^".*"$/.test(v) ? v.slice(1, -1).replace(/\\"/g, '"') : v === "true" ? true : v === "false" ? false : v;
	}
	return { metadata, body: src.slice(m[0].length) };
};

// mdsvex's own heading-id algorithm (github-slugger style): lowercase, drop
// anything that isn't a letter/mark/digit/connector-punctuation/space/hyphen,
// spaces to hyphens. Kept here so the rendered heading and the TOC agree.
const DROP = /[^\p{L}\p{M}\p{Nd}\p{Nl}\p{Pc}\p{Alphabetic}\p{Cs} -]/gu;
export const slug = (text) => text.toLowerCase().replace(DROP, "").replace(/ /g, "-");

/** slug(text), de-duped against what `seen` (a Map) has given out so far: "x", "x-1", "x-2"… */
export const uniqueSlug = (text, seen) => {
	const id = slug(text);
	const n = seen.get(id) || 0;
	seen.set(id, n + 1);
	return n ? `${id}-${n}` : id;
};
