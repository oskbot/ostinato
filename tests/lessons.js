import test from "ava";
import fs from "node:fs";
import path from "node:path";

// README "Writing a lesson", the part a test can check. A debt is a step that breaks a rule
// today, by name: fix the step and take it off the list; don't add to it.
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith(".md") && e.name !== "index.md" ? [path.join(dir, e.name)] : []));
const steps = walk("src/content/ex").map((f) => ({ f: f.replace("src/content/ex/", ""), s: fs.readFileSync(f, "utf8").replace(/^---[\s\S]*?---/, "") }));
// a step's own words: no elements, no <details>, no markdown marks
const own = (s) => s.replace(/<details>[\s\S]*?<\/details>/g, "").replace(/<([a-z-]+)[^>]*>[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, "").replace(/\]\([^)]*\)/g, "]").replace(/[*#[\]]/g, "");
const words = (s) => own(s).split(/\s+/).filter(Boolean).length;
const failing = (rule, debts = []) => steps.filter((x) => rule(x) && !debts.includes(x.f)).map((x) => x.f);

test("a step's own words stay under 70", (t) => {
	t.deepEqual(failing((x) => words(x.s) > 70, ["songs/004-gypsy-woman-the-riff.md"]), []);
});

test("one line, then the task", (t) => {
	// what comes before the first quest, band, tapper or quiz
	const before = (s) => s.split(/<(?:quest-list|jam-band|beat-tap|ear-quiz|div data-slot)/)[0];
	t.deepEqual(failing((x) => words(before(x.s)) > 30), []);
});

test("a step that plays draws at most one more piano", (t) => {
	const drawn = (s) => (s.replace(/<details>[\s\S]*?<\/details>/g, "").match(/<chord-shapes|<key-map(?![^>]*view="names")/g) || []).length;
	t.deepEqual(failing((x) => /<quest-list|<jam-band/.test(x.s) && drawn(x.s) > 1), []);
});

test("the page doesn't say a tip again", (t) => {
	const norm = (s) => s.toLowerCase().replace(/[^a-z♯♭ ]/g, " ").replace(/\s+/g, " ").trim();
	const said = failing((x) => {
		const page = norm(own(x.s));
		return [...x.s.matchAll(/tip="([^"]+)"/g)].some((m) => norm(m[1]).split(" ").length >= 5 && page.includes(norm(m[1])));
	});
	t.deepEqual(said, []);
});

test("no words that leave someone out", (t) => {
	const no = [/you just played/i, /you already/i, /everyone knows/i, /you don't need to/i, /don't worry/i, /the secret/i, /the trick/i, /in the ⋯ menu/i, /\bsimply\b/i, /\bobviously\b/i];
	const bad = steps.flatMap((x) => no.filter((r) => r.test(own(x.s))).map((r) => `${x.f}: ${r}`));
	t.deepEqual(bad, []);
});
