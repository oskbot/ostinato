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

// nothing in the studio is done until a lesson has you use it (README, "When a device is done"):
// every registered device is named by a lesson, as device="<id>" or param="<id>.<param>"
// on one of its elements. Known debts go here, by id, and come off when a lesson pays them.
const LESSON_DEBTS = [];

test("every device is taught by a lesson", async (t) => {
	const { listDevices } = await import("../src/lib/audio/devices.js");
	// plugins register themselves on import; vite finds them with a glob, here we walk the folders
	const root = "src/lib/plugins";
	for (const role of fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()))
		for (const id of fs.readdirSync(path.join(root, role.name)))
			if (fs.existsSync(path.join(root, role.name, id, "index.js"))) await import("../" + path.join(root, role.name, id, "index.js"));
	const ids = listDevices().map((d) => d.id);
	const lessons = walk("src/content/ex").map((f) => fs.readFileSync(f, "utf8")).join("\n");
	const taught = (id) => new RegExp(`\\s(device="${id}"|param="${id}\\.)`).test(lessons);
	t.true(ids.length > 0);
	t.deepEqual(ids.filter((id) => !taught(id) && !LESSON_DEBTS.includes(id)), [], "a device no lesson uses: write the lesson step, or list it in LESSON_DEBTS");
	t.deepEqual(LESSON_DEBTS.filter((id) => !ids.includes(id) || taught(id)), [], "a debt that's paid or gone: take it off LESSON_DEBTS");
});

// the studio's own features count too: a loop, a layer, a track, sharing or saving are each done
// by some lesson step (<quest-item type="studio" do="…">), not only described. Debts as for devices.
const STUDIO = ["loop", "layer", "track", "play", "share"];
const STUDIO_DEBTS = [];
test("every studio feature is done in a lesson step", (t) => {
	const lessons = walk("src/content/ex").map((f) => fs.readFileSync(f, "utf8")).join("\n");
	const done = new Set([...lessons.matchAll(/<quest-item[^>]*\stype="studio"[^>]*\sdo="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)));
	t.deepEqual(STUDIO.filter((f) => !done.has(f) && !STUDIO_DEBTS.includes(f)), [], "a studio feature no lesson step does: write the step, or list it in STUDIO_DEBTS");
	t.deepEqual(STUDIO_DEBTS.filter((f) => done.has(f)), [], "a debt that's paid: take it off STUDIO_DEBTS");
});

// home is played before anything is asked: without this the layout folds its keys on every note drawn
test("home's keys are always open", (t) => {
	t.regex(fs.readFileSync("src/content/index.md", "utf8"), /data-plays="always"/);
});

// /ex is written by tools/gen-lesson-list.mjs: it links every lesson step, in path order, so none goes missing
test("/ex lists every lesson step in order", async (t) => {
	const { STAGES } = await import("../src/lib/stages.js");
	const steps = STAGES.filter((s) => s.folder).flatMap((s) => fs.readdirSync(path.join("src/content", s.folder)).filter((f) => f.endsWith(".md")).sort().map((f) => `/${s.folder}/${f.replace(/\.md$/, "")}`));
	const listed = [...fs.readFileSync("src/content/ex/index.md", "utf8").matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]);
	t.deepEqual(listed, steps, "run node tools/gen-lesson-list.mjs");
});

// a finished step ends on music: every lesson's quest card (but the studio's, where your own groove plays) has then="…"
test("every lesson step ends on music", (t) => {
	const bare = walk("src/content/ex").flatMap((f) => [...fs.readFileSync(f, "utf8").matchAll(/<quest-list(?![^>]*\scompact)(?![^>]*\sthen=)[^>]*>/g)].map(() => f));
	t.deepEqual(bare, [], "give the <quest-list> a then=\"midi …\" to play when it's done");
});

// a lesson step git ever removed still has an address: MOVED in src/lib/stages.js sends it to the step that replaced it
test("no removed lesson step 404s", async (t) => {
	const { execFileSync } = await import("node:child_process");
	const { MOVED } = await import("../src/lib/stages.js");
	let log;
	try {
		log = execFileSync("git", ["log", "--no-renames", "--diff-filter=D", "--name-only", "--format=", "--", "src/content/ex"], { encoding: "utf8" });
	} catch {
		return t.pass("no git history here");
	}
	const gone = [...new Set(log.split("\n").filter((f) => f.endsWith(".md") && !fs.existsSync(f)))].map((f) => f.replace(/^src\/content\//, "").replace(/\.md$/, ""));
	t.deepEqual(gone.filter((p) => !MOVED[p]), [], "add the old path to MOVED in src/lib/stages.js");
	const real = (p) => fs.existsSync(`src/content/${p}.md`);
	t.deepEqual(Object.entries(MOVED).filter(([, to]) => !real(to)), [], "MOVED points at a step that isn't there");
});
