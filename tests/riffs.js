import test from "ava";
import { RIFFS, riff, pickBars, barOf } from "../src/lib/music/riffs.js";
import { encode, decode, fits } from "../src/lib/music/clip.js";
import { detectChord } from "../src/lib/music/notation.js";

const gypsy = riff("gypsy-woman");

test("every bar: five bass hits and five stabs, taking turns", (t) => {
	for (let b = 0; b < gypsy.clips.piano.bars; b++) {
		const bass = [...new Set(barOf(gypsy.clips.bass, b).map((n) => n.step))];
		const stabs = [...new Set(barOf(gypsy.clips.piano, b).map((n) => n.step))];
		t.deepEqual(bass, [0, 4, 7, 10, 13], `bar ${b + 1} bass`);
		t.deepEqual(stabs, [2, 5, 8, 11, 14], `bar ${b + 1} stabs`);
	}
});

test("the bass under each stab names the chord the score says", (t) => {
	const named = (b) => {
		const bass = barOf(gypsy.clips.bass, b);
		const stabs = barOf(gypsy.clips.piano, b);
		return [...new Set(stabs.map((s) => s.step))].map((step) => {
			const under = bass.filter((n) => n.step < step).at(-1).midi;
			return detectChord([under, ...stabs.filter((n) => n.step === step).map((n) => n.midi)]);
		});
	};
	t.deepEqual(named(0), ["Am7", "Am7", "Bbmaj7", "Bbmaj7", "Bbmaj7"]);
	t.deepEqual(named(2).slice(0, 2), ["Dm7", "Dm7"]);
	t.deepEqual(named(5), ["E7", "E7", "Eb7", "Dm7", "Dm7"]);
});

test("a riff is a link the sketchpad opens, organ first", (t) => {
	for (const r of Object.values(RIFFS)) {
		const clips = [r.clips.piano, r.clips.bass];
		t.true(fits(clips));
		const back = decode(encode(clips));
		t.is(back.length, 2);
		t.deepEqual(back[0].notes, r.clips.piano.notes);
		t.deepEqual(back[1].notes, r.clips.bass.notes);
		t.is(back[0].program, 17);
	}
});

test("bars to loop", (t) => {
	t.deepEqual(pickBars("1 3", 8), [0, 2]);
	t.deepEqual(pickBars("1-4", 8), [0, 1, 2, 3]);
	t.deepEqual(pickBars("", 3), [0, 1, 2]);
	t.deepEqual(pickBars("9 x", 8), [0, 1, 2, 3, 4, 5, 6, 7]);
});
