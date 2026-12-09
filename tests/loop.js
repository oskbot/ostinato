import test from "ava";
import { loopClip, onsets } from "../src/lib/music/loop.js";

// an uneven phrase, played without the click
const take = [
	{ on: 1000, off: 1300, midi: 60, vel: 90 },
	{ on: 1370, off: 1500, midi: 62 },
	{ on: 1910, off: 2400, midi: 64 },
	{ on: 2025, off: 2400, midi: 67 },
	{ on: 2810, off: 3330, midi: 65 },
];

test("off the click a loop is the phrase as played: onsets within 30 ms of the take, length to its end", (t) => {
	const c = loopClip(take, { from: 1000, to: 2810, click: null, bpm: 90, beats: 4 });
	t.is(c.play, "free");
	t.is(c.free.len, 2330);
	c.free.notes.forEach((n, i) => t.true(Math.abs(n.at + 1000 - take[i].on) <= 30));
	t.deepEqual(c.free.notes.map((n) => n.midi), [60, 62, 64, 67, 65]);
	// the grid version kept beside it
	t.true(c.grid.notes.length === 5 && c.grid.bars >= 1);
});

test("trimmed: only the onsets between from and to", (t) => {
	const c = loopClip(take, { from: 1370, to: 2025 });
	t.deepEqual(c.free.notes.map((n) => [n.at, n.midi]), [[0, 62], [540, 64], [655, 67]]);
	t.is(c.free.len, 1030);
	t.deepEqual(onsets(take), [1000, 1370, 1910, 2025, 2810]);
});

test("on the click the notes snap to the click's own grid, the loop starting on its bar", (t) => {
	// 120 bpm: a sixteenth is 125 ms; the click's downbeat at 900 ms
	const c = loopClip(take, { from: 1000, to: 2810, click: { beat0: 900 }, bpm: 120, beats: 4 });
	t.is(c.play, "grid");
	t.deepEqual(c.grid.notes.map((n) => n.step), [1, 4, 8, 9, 15]);
	t.is(c.grid.bars, 2);
});
