import test from "ava";
import { search } from "../src/lib/search.js";

const docs = [{ type: "lesson", title: "The four chord loop", sub: "First chords", href: "/ex/practice/005-four-chord-loop", text: "" }];
const titles = (q, o) => search(q, { docs, ...o }).map((r) => r.title);

test("c major finds the scale in C and the C chord", (t) => {
	const r = titles("c major");
	t.is(r[0], "C major");
	t.true(r.includes("C"));
});
test("note names in every system", (t) => {
	t.true(titles("do").includes("C"));
	t.true(titles("ré mineur").includes("D natural minor"));
	t.true(titles("H").includes("B"));
	t.true(titles("cis").includes("C♯"));
	t.true(titles("do", { system: "solfege" }).includes("do"));
});
test("part of a word", (t) => {
	t.true(titles("pentato").includes("Minor pentatonic"));
	t.true(titles("loop").includes("The four chord loop"));
});
test("type filter", (t) => {
	t.true(search("minor", { type: "interval" }).every((r) => r.type === "interval"));
	t.deepEqual(titles("zzz"), []);
});
test("a bare note is the note and its chords, first", (t) => {
	const r = titles("do");
	t.is(r[0], "C");
	t.false(r.some((x) => /dorian|altered/.test(x)));
	t.is(titles("cis")[0], "C♯");
});
test("c major: the scale, then the chord", (t) => t.deepEqual(titles("c major").slice(0, 2), ["C major", "C"]));
test("a note name doesn't find pages by their first letters", (t) => {
	const r = search("do", { docs: [{ type: "page", title: "Docs", sub: "", href: "/docs", text: "" }] });
	t.false(r.some((x) => x.title === "Docs"));
});
