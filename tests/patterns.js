import test from "ava";
import { DRUMS, BASS, PIANO, FEELS, DRUM_NAMES, LEVELS, find, drumHits, hitsAt, toggleStep, swungStep, bassNotes, pianoNotes, toneMidi, parseRows, formatRows } from "../src/lib/music/patterns.js";
import { parseChord } from "../src/lib/music/chords.js";

test("drum patterns are pure data: GM percussion keys, 16 steps of . x X o", (t) => {
	t.is(new Set(DRUMS.map((p) => p.id)).size, DRUMS.length);
	for (const p of DRUMS) {
		t.true(p.swing >= 0.5 && p.swing < 1, p.id);
		for (const [key, line] of Object.entries(p.rows)) {
			t.truthy(DRUM_NAMES[key], `${p.id}: ${key} is a GM percussion key`);
			t.is(line.length, 16, `${p.id} ${key}`);
			t.true([...line].every((c) => c in LEVELS), `${p.id} ${key}`);
		}
	}
});
test("bass and piano patterns stay inside the bar", (t) => {
	for (const p of [...BASS, ...PIANO])
		for (const [step, tone, len, level] of p.notes) {
			t.true(step >= 0 && step + len <= 16, p.id);
			t.true(level > 0 && level <= 1, p.id);
			t.true(["1", "3", "5", "7", "8", "next", ">", "chord"].includes(tone), p.id);
		}
	for (const feel of Object.values(FEELS)) {
		t.is(find(DRUMS, feel.drums).id, feel.drums);
		t.is(find(BASS, feel.bass).id, feel.bass);
		t.is(find(PIANO, feel.piano).id, feel.piano);
		for (const program of Object.values(feel.programs)) t.true(Number.isInteger(program) && program >= 0 && program < 128);
	}
});
test("rock: the band's groove, step by step", (t) => {
	const rock = find(DRUMS, "rock").rows;
	const at = (key) => drumHits(rock).filter((h) => h.key === key).map((h) => h.step);
	t.deepEqual(at(36), [0, 6, 8]); // kick on 1, the "and" of 2, 3
	t.deepEqual(at(38), [4, 12]); // snare on 2 and 4
	t.deepEqual(at(42), [0, 2, 4, 6, 8, 10, 12, 14]); // hats on eighths
	t.deepEqual(hitsAt(rock, 4).map((h) => h.key).sort(), [38, 42]);
	t.is(hitsAt(rock, 0).find((h) => h.key === 42).level, LEVELS.X);
});
test("toggling a step is pure and only touches that step", (t) => {
	const rock = find(DRUMS, "rock").rows;
	const on = toggleStep(rock, 38, 14);
	t.is(on[38], "....X.......X.x.");
	t.is(rock[38], "....X.......X...");
	t.is(toggleStep(on, 38, 14)[38], rock[38]);
	t.is(toggleStep(rock, 39, 0)[39], "x...............");
	t.is(on[36], rock[36]);
});
test("swing moves the off-beat eighth to the last triplet", (t) => {
	t.is(swungStep(6, 0.5), 6);
	t.is(swungStep(4, 2 / 3), 4);
	t.is(swungStep(6, 2 / 3), 4 + 8 / 3);
	t.is(swungStep(1, 0.5), 1);
});
test("bass: roots for rock, a walk for swing", (t) => {
	const [am, f] = ["Am", "F"].map(parseChord);
	t.deepEqual(bassNotes(find(BASS, "roots"), am, f).map((n) => n.midi), [45, 45, 41]);
	const [dm7, g7] = ["Dm7", "G7"].map(parseChord);
	// D, F, A, then a half step into G
	t.deepEqual(bassNotes(find(BASS, "walk"), dm7, g7).map((n) => n.midi), [38, 41, 45, 42]);
	t.is(toneMidi("7", g7), 43 + 10);
	t.is(toneMidi("3", am), 48);
});
test("piano: the chord as voiced, on the pattern's steps", (t) => {
	const dm7 = parseChord("Dm7");
	const notes = pianoNotes(find(PIANO, "charleston"), dm7, dm7);
	t.deepEqual(notes.filter((n) => n.step === 0).map((n) => n.midi), dm7.voicing);
	t.deepEqual([...new Set(notes.map((n) => n.step))], [0, 6]);
});
test("drum rows read from HTML without braces, and back", (t) => {
	const rock = find(DRUMS, "rock").rows;
	t.deepEqual(parseRows(formatRows(rock)), rock);
	t.deepEqual(parseRows("38:....X... 36:X......."), { 38: "....X...", 36: "X......." });
	t.deepEqual(parseRows('{"42":"x.x."}'), { 42: "x.x." });
});
