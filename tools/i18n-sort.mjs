// Keeps the interface words in src/lib/i18n/{en,de,fr}.json sorted by key, so two branches
// that each add words touch different lines and merge cleanly. tests/i18n.js checks it.
// Usage: node tools/i18n-sort.mjs (rewrites the files in place). It also settles a merge
// conflict in them: both sides' keys are kept; a key both sides changed keeps ours, and says so.
import fs from "node:fs";

const dir = new URL("../src/lib/i18n/", import.meta.url).pathname;
const PAIR = /^\s*("(?:[^"\\]|\\.)*")\s*:\s*("(?:[^"\\]|\\.)*"),?\s*$/;
/** the words in a file, even one with conflict markers: one "key": "value" per line */
const read = (text, lang) => {
	const out = {};
	for (const line of text.split("\n")) {
		const m = line.match(PAIR);
		if (!m) continue;
		const [k, v] = [JSON.parse(m[1]), JSON.parse(m[2])];
		if (k in out && out[k] !== v) console.log(`${lang}: "${k}" differs between the sides; kept ${JSON.stringify(out[k])}`);
		else out[k] = v;
	}
	return out;
};
/** the text a language file should have: its keys in order, tab-indented */
export const sorted = (text, lang = "") => {
	const strings = read(text, lang);
	return JSON.stringify(Object.fromEntries(Object.keys(strings).sort().map((k) => [k, strings[k]])), null, "\t") + "\n";
};
if (import.meta.url === `file://${process.argv[1]}`)
	for (const lang of ["en", "de", "fr"]) {
		const file = `${dir}${lang}.json`, text = fs.readFileSync(file, "utf8"), fixed = sorted(text, lang);
		JSON.parse(fixed);
		if (fixed !== text) fs.writeFileSync(file, fixed), console.log(`sorted ${lang}.json`);
	}
