import test from "ava";
import { chords, chordBySlug, chordsOfKind, lessonsOfKind } from "../src/lib/music/library.js";
import { KINDS, neighbours, rootsOf, symbolOf } from "../src/lib/music/kinds.js";
import { intervalById } from "../src/lib/music/intervals.js";
import { NOTES } from "../src/lib/music/notes.js";
import { parseChord } from "../src/lib/music/chords.js";
import fs from "node:fs";

test("every kind on every root: 96 chords, each its own page", (t) => {
	t.is(chords.length, 96);
	t.is(new Set(chords.map((c) => c.slug)).size, 96);
	for (const c of chords) t.is(chordBySlug(c.slug), c, c.slug);
	for (const k of KINDS) t.is(chordsOfKind(k.id).length, 12, k.id);
});
test("the hand-written ones keep their words", (t) => {
	t.is(chords.filter((c) => c.written).length, 16);
	t.regex(chordBySlug("Am").about, /sad sibling/);
	t.regex(chordBySlug("Dbmaj7").about, /^D♭–F–A♭–C: the major seventh chord on D♭/);
});
test("any spelling finds its chord", (t) => {
	t.is(chordBySlug("Dbm").slug, "Csharpm");
	t.is(chordBySlug("Csharp7").slug, "Db7");
});
test("kind pages and chord slugs can't clash, not even ignoring case", (t) => {
	const slugs = new Set(chords.map((c) => c.slug.toLowerCase()));
	for (const k of KINDS) t.false(slugs.has(k.id.toLowerCase()), k.id);
});
test("every link on a kind page goes somewhere", (t) => {
	const lessons = (p) => fs.existsSync(`src/content/${p}.md`);
	for (const k of KINDS) {
		for (const part of k.recipe.slice(1)) t.truthy(intervalById(part.interval), `${k.id} ${part.name}`);
		for (const root of rootsOf(k)) {
			t.truthy(chordBySlug(symbolOf(k, root).replace("#", "sharp")), symbolOf(k, root));
			for (const n of neighbours(k, root)) t.true(KINDS.includes(n.kind), `${k.id} ${n.text}`);
		}
		t.true(neighbours(k).length > 0, k.id);
		for (const p of lessonsOfKind(k.id)) t.true(lessons(p), p);
	}
});
test("next to it, in plain words", (t) => {
	const near = neighbours(KINDS.find((k) => k.id === "major-seventh"), "C").map((n) => n.text);
	t.true(near.includes("Leave off the major 7th, B, and it's major."));
	t.true(near.includes("Lower the major 7th, B, a half step to B♭, and it's a dominant seventh."));
	t.true(neighbours(KINDS.find((k) => k.id === "major-sixth"), "C").some((n) => n.text.includes("Am7")));
});
test("notes take the letter of their degree", (t) => {
	t.deepEqual(parseChord("Db7").notes, ["Db", "F", "Ab", "Cb"]);
	t.deepEqual(parseChord("Bdim7").notes, ["B", "D", "F", "Ab"]);
	t.deepEqual(parseChord("Cdim7").notes, ["C", "Eb", "Gb", "A"]);
});
test("twelve notes, black keys with two names", (t) => {
	t.is(NOTES.length, 12);
	t.deepEqual(NOTES.find((n) => n.id === "Db").spellings, ["C#", "Db"]);
	t.is(NOTES.filter((n) => n.black).length, 5);
});
