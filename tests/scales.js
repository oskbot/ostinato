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
	t.deepEqual(chordsOf([0, 2, 4, 5, 7, 9, 11], "C", true).map((c) => c.symbol), ["Cmaj7", "Dm7", "Em7", "Fmaj7", "G7", "Am7", "Bm7b5"]);
	t.deepEqual(relatives(SCALES.find((s) => s.id === "major")).map((r) => r.scale.id), ["dorian", "phrygian", "lydian", "mixolydian", "minor", "locrian"]);
	t.true(scalesWith(["C", "E", "G"]).some((m) => m.scale.id === "major" && m.root === "C"));
});
test("chordsOf across 5, 6, 7, 8 and 12-note scales", (t) => {
	const byId = (id) => SCALES.find((s) => s.id === id).steps;
	// 5-note: G Tizita minor matches library kinds (Gm, Eb, Ebmaj7) and leaves other degrees unnamed
	const tiz = chordsOf(byId("tizita-minor"), "G");
	t.deepEqual(tiz.map((c) => c.symbol), ["Gm", null, null, null, "Eb"]);
	t.deepEqual(tiz[0].notes, ["G", "Bb", "D"]);
	t.deepEqual(tiz[1].notes, ["A", "D", "G"]);
	t.deepEqual(chordsOf(byId("tizita-minor"), "G", true).map((c) => c.symbol), [null, null, null, null, "Ebmaj7"]);
	// 7-note: C double harmonic leaves non-kind stacks unnamed (no false labels)
	t.deepEqual(chordsOf(byId("double-harmonic"), "C").map((c) => c.symbol), ["C", "Db", "Em", "Fm", null, "Abaug", null]);
	// 6-note: C blues matches Cm / Eb and Cm7 / Eb6; whole-tone gives aug triads
	t.deepEqual(chordsOf(byId("blues"), "C").map((c) => c.symbol), ["Cm", "Eb", null, null, null, null]);
	t.deepEqual(chordsOf(byId("blues"), "C", true).map((c) => c.symbol), ["Cm7", "Eb6", null, null, null, null]);
	t.deepEqual(chordsOf(byId("whole-tone"), "C").map((c) => c.quality), ["aug", "aug", "aug", "aug", "aug", "aug"]);
	// 8-note: bebop dominant matches C7 on degree 1
	t.is(chordsOf(byId("bebop-dominant"), "C", true)[0].symbol, "C7");
	// 12-note chromatic: omitted
	t.deepEqual(chordsOf(byId("chromatic"), "C"), []);
	// every chord across every scale has strictly ascending midi
	for (const s of SCALES) {
		for (const sev of [false, true]) {
			for (const c of chordsOf(s.steps, "G", sev)) {
				t.true(c.midi.every((m, i) => i === 0 || m > c.midi[i - 1]), `${s.id} deg ${c.degree}`);
			}
		}
	}
});
