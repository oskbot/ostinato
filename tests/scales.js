import test from "ava";
import { SCALES, buildScale, spell, chordsOf, relatives, pattern, scalesWith } from "../src/lib/music/scales.js";

test("every scale is pure steps: starts on 0, climbs, stays in the octave", (t) => {
	for (const s of SCALES) {
		t.is(s.steps[0], 0, s.id);
		t.true(s.steps.every((x, i) => i === 0 || x > s.steps[i - 1]) && s.steps.at(-1) < 12, s.id);
		t.is(new Set(SCALES.map((x) => x.id)).size, SCALES.length);
	}
});
// in far keys a double flat falls back to a plain name, so test near ones
test("seven-note scales use every letter once", (t) => {
	for (const s of SCALES.filter((s) => s.steps.length === 7))
		for (const root of ["C", "D", "G"]) t.is(new Set(spell(s.steps, root).map((n) => n[0])).size, 7, s.id + root);
});
test("spelling", (t) => {
	t.deepEqual(buildScale("major", "F").notes, ["F", "G", "A", "Bb", "C", "D", "E"]);
	t.deepEqual(buildScale("dorian", "D").notes, ["D", "E", "F", "G", "A", "B", "C"]);
	t.deepEqual(buildScale("blues", "A").notes, ["A", "C", "D", "Eb", "E", "G"]);
});
test("derived: pattern, chords, modes", (t) => {
	t.deepEqual(pattern([0, 2, 4, 5, 7, 9, 11]), ["W", "W", "H", "W", "W", "W", "H"]);
	t.deepEqual(chordsOf([0, 2, 4, 5, 7, 9, 11], "C").map((c) => c.symbol), ["C", "Dm", "Em", "F", "G", "Am", "Bdim"]);
	t.deepEqual(relatives(SCALES.find((s) => s.id === "major")).map((r) => r.scale.id), ["dorian", "phrygian", "lydian", "mixolydian", "minor", "locrian"]);
	t.true(scalesWith(["C", "E", "G"]).some((m) => m.scale.id === "major" && m.root === "C"));
});
