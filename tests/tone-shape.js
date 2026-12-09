import test from "ava";
import { bounds, identify, keyWindow, toneInterval, tonesOf, transpose } from "../src/lib/music/tone-shape.js";
import { chords } from "../src/lib/music/library.js";

// The first gesture changes one voice, not a whole transposition or a preset.
test("the altered third is spelled and linked to what actually sounds", t => {
	const major = tonesOf("C E G");
	t.deepEqual(major, [60, 64, 67]);
	t.deepEqual(identify(major).names, ["C", "E", "G"]);
	major[1]--;
	t.deepEqual(identify(major), { symbol: "Cm", names: ["C", "Eb", "G"], path: "library/chords/Cm" });
	major[1]--;
	t.falsy(identify(major).path);
	t.deepEqual(identify(major).names, ["C", "D", "G"]);
});

test("every library voicing, on all twelve roots, finds a real entry", t => {
	for (const chord of chords) {
		const shape = identify(chord.voicing);
		t.is(shape.path, `library/chords/${chord.slug}`);
		t.deepEqual(shape.names, chord.notes);
	}
});

test("two movable tones name an interval and retain its key in the link", t => {
	t.deepEqual(identify([69, 73]), { interval: "major-3rd", names: ["A", "C#"], path: "library/intervals/major-3rd?key=A" });
	t.is(identify([69, 74]).interval, "perfect-4th");
	t.falsy(identify([60, 73]).path); // don't call a ninth a second
});

test("invalid pitches and duplicates aren't movable voices; bounds never cross a neighbour", t => {
	t.deepEqual(tonesOf("67 60 129 nonsense 64 64"), [60, 64, 67]);
	t.deepEqual(bounds([0, 1, 127], 0), [0, 0]);
	t.deepEqual(bounds([60, 64, 67], 1), [61, 66]);
	t.deepEqual(bounds([126, 127], 1), [127, 127]);
});

test("a phone window has room for 44px keys, the selected pitch and both half steps", t => {
	for (let m = 0; m <= 127; m++) {
		for (const width of [224, 256, 320, 390, 600]) {
			const win = keyWindow([0, m, 127], 1, width);
			t.true(width / win.count >= 44);
			t.true(win.lo <= Math.max(0, m - 1) && win.hi >= Math.min(127, m + 1), `${m}, ${width}: ${win.lo}–${win.hi}`);
		}
	}
});

test("Next key carries the starting shape to each of the twelve roots, nearest first", t => {
	const c = tonesOf("C E G");
	t.deepEqual(transpose(c, "F"), [65, 69, 72]);
	t.deepEqual(transpose(c, "G"), [55, 59, 62]);
	t.deepEqual(transpose(c, "Eb"), transpose(c, "D#"));
	const pcs = new Set(["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"].map(r => transpose(c, r)[0] % 12));
	t.is(pcs.size, 12);
	t.deepEqual(transpose(c, "nope"), c);
});

test("the moved third links to its interval above the root", t => {
	t.is(toneInterval([60, 63, 67], 1).interval, "minor-3rd");
	t.is(toneInterval([65, 69, 72], 1).path, "library/intervals/major-3rd?key=F");
	t.is(toneInterval([60, 63, 67], 2).interval, "perfect-5th");
	t.is(toneInterval([60, 63, 67], 0), null);
	t.is(toneInterval([60, 64], 1), null); // an interval is already its own name
});
