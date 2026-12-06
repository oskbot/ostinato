import test from "ava";
import fs from "node:fs";
import path from "node:path";

// pages are plain words and our elements; the shells and components do the styling
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith(".md") ? [path.join(dir, e.name)] : []));

test("no CSS in markdown pages", (t) => {
	const bad = walk("src/content").flatMap((f) => {
		const s = fs.readFileSync(f, "utf8");
		return [/<style[\s>]/i, /\sstyle=/i, /\sclass=/i, /<link[^>]+stylesheet/i].filter((r) => r.test(s)).map((r) => `${f}: ${r}`);
	});
	t.deepEqual(bad, []);
});
