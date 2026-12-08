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
test("maj7: the kind first, then its twelve chords", (t) => {
	const r = search("maj7", { docs });
	t.is(r[0].title, "Major seventh");
	t.is(r[0].href, "/library/chords/major-seventh");
	t.deepEqual(r.slice(1, 13).map((x) => x.title), ["Cmaj7", "D♭maj7", "Dmaj7", "E♭maj7", "Emaj7", "Fmaj7", "F♯maj7", "Gmaj7", "A♭maj7", "Amaj7", "B♭maj7", "Bmaj7"]);
});
test("a kind by its name", (t) => {
	t.is(search("major seventh", { docs })[0].href, "/library/chords/major-seventh");
	t.is(search("half diminished", { docs })[0].href, "/library/chords/half-diminished");
	t.is(search("m7", { docs })[0].title, "Minor seventh");
});
test("a note finds its page first", (t) => {
	const r = search("C", { docs });
	t.is(r[0].type, "note");
	t.is(r[0].href, "/library/notes/C");
	t.is(search("cis", { docs })[0].href, "/library/notes/Db");
});
test("a kind says it's a kind", (t) => {
	const r = search("maj7", { docs });
	t.true(r[0].kind);
	t.falsy(r[1].kind);
});
