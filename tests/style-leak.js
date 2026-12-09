import test from "ava";
import fs from "node:fs";
import path from "node:path";

/*
  A page-wide CSS rule like `note-scratch output` is a descendant selector: it also
  reaches any <output> nested inside a *different* custom element that note-scratch
  happens to contain (its popovers included, since they're light DOM, not shadow DOM).
  `note-scratch > output` or `scratch-loop output` (naming the real owner) don't leak.

  This finds every such rule and checks, from each component's own markup (not its
  comments), whether a nested custom element's subtree also has a matching element.
  Known debts (real today, not caused by this change) are allowed through; take one
  off when its rule is narrowed.
*/
const KNOWN_DEBTS = ['piano-app.css: "piano-app select" also reaches piano-midi', 'ui.css: "favourites-list li" also reaches entry-card', 'ui.css: "favourites-list small" also reaches key-map'];

const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

function tagFiles() {
	const out = {};
	for (const reg of ["src/lib/register.js", "src/lib/piano/index.js"]) {
		const src = fs.readFileSync(reg, "utf8");
		const dir = path.dirname(reg);
		const imports = {};
		for (const m of src.matchAll(/import\s+(?:\w+,\s*)?(\w+)[^"']*["'](\.[^"']+)["']/g)) imports[m[1]] = path.resolve(dir, m[2]);
		for (const m of src.matchAll(/"([a-z]+(?:-[a-z]+)+)":\s*(\w+)/g)) if (imports[m[2]]) out[m[1]] = imports[m[2]];
	}
	return out;
}

// custom-element tags a component's own markup mentions, as real descendants (comments stripped)
function childTags(file, ownTag) {
	if (!file || !fs.existsSync(file)) return [];
	const tags = new Set();
	for (const m of strip(fs.readFileSync(file, "utf8")).matchAll(/<([a-z][a-z0-9-]*)[\s>/]/g)) if (m[1] !== ownTag && m[1].includes("-")) tags.add(m[1]);
	return [...tags];
}

// does tag's own markup, or (recursively) a custom element it contains, have `el` (with
// name="…" when given)? Walking down from one of a host's children, this is exactly what
// a page-wide `host el` selector would also match.
function containsSimple(tag, el, name, files, seen = new Set()) {
	if (seen.has(tag)) return false;
	seen.add(tag);
	const file = files[tag];
	if (!file || !fs.existsSync(file)) return false;
	const src = strip(fs.readFileSync(file, "utf8"));
	const re = name ? new RegExp(`<${el}[^>]*\\bname=["']${name}["']`) : new RegExp(`<${el}[\\s>/]`);
	if (re.test(src)) return true;
	return childTags(file, tag).some((t) => containsSimple(t, el, name, files, seen));
}

// a two-token descendant selector "host el" or "host el[name=\"x\"]": the nested custom
// element it also reaches into, or null if it's fine (a `>` selector never matches here,
// and naming another custom element by its own tag is never ambiguous)
export function leaks(selector, files) {
	const m = selector.match(/^([a-z][a-z0-9-]*-[a-z0-9-]+)\s+([a-z][a-z0-9-]*)(?:\[name=["']([^"']+)["']\])?$/);
	if (!m || !files[m[1]] || files[m[2]]) return null;
	const [, host, el, name] = m;
	return childTags(files[host], host).find((child) => containsSimple(child, el, name, files)) || null;
}

test("a descendant selector on a component host must not also reach into a nested component's own parts (checker itself)", (t) => {
	const files = tagFiles();
	t.is(leaks("note-scratch output", files), "scratch-loop");
	t.is(leaks('note-scratch p[name="said"]', files), "scratch-loop");
	t.is(leaks("note-scratch a[name=\"all\"]", files), null, "a selector that doesn't leak stays null");
});

test("no new style leaks in src/lib/css (see KNOWN_DEBTS for the ones already here)", (t) => {
	const files = tagFiles();
	const found = [];
	for (const css of fs.readdirSync("src/lib/css").filter((f) => f.endsWith(".css"))) {
		const text = fs.readFileSync(path.join("src/lib/css", css), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
		for (const m of text.matchAll(/([^{}]+)\{/g))
			for (const raw of m[1].split(",")) {
				const sel = raw.trim().replace(/\s+/g, " ");
				const hit = leaks(sel, files);
				if (hit) found.push(`${css}: "${sel}" also reaches ${hit}`);
			}
	}
	t.deepEqual(found.filter((f) => !KNOWN_DEBTS.includes(f)), []);
});
