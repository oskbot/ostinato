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

// every element we define has a docs page, or is listed on the components page
test("every component is documented", (t) => {
	const tags = ["src/lib/register.js", "src/lib/piano/index.js"].flatMap((f) => [...fs.readFileSync(f, "utf8").matchAll(/"([a-z]+(?:-[a-z]+)+)":/g)].map((m) => m[1]));
	const index = fs.readFileSync("src/content/docs/components/index.md", "utf8");
	const groove = fs.readFileSync("src/content/docs/components/groovebox.md", "utf8");
	const missing = tags.filter((tag) => !fs.existsSync(`src/content/docs/components/${tag}.md`) && !index.includes(`<${tag}>`) && !groove.includes(`<${tag}>`));
	t.true(tags.length > 10);
	t.deepEqual(missing, []);
});

// home is played before anything is asked: without this the layout folds its keys on every note drawn
test("home's keys are always open", (t) => {
	t.regex(fs.readFileSync("src/content/index.md", "utf8"), /data-plays="always"/);
});
