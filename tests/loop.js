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

test("a layer is one pass of what you played over the loop, folded onto it where you played it", async (t) => {
	const { layerClip } = await import("../src/lib/music/loop.js");
	const loop = loopClip(take, { from: 1000, to: 2810 }); // free, 2330 ms
	// a pass began at 10000 ms; recording from 10700 for one pass (2330 ms): notes wrap round its end
	const played = [
		{ on: 10800, off: 11000, midi: 72 }, // 800 into the pass
		{ on: 12100, off: 12200, midi: 74 }, // 2100
		{ on: 12500, off: 12700, midi: 76 }, // 2500 -> wraps to 170
		{ on: 13100, off: 13200, midi: 77 }, // after the pass: not in the layer
	];
	const l = layerClip(played, { from: 10700, period: 2330, pass0: 10000, loop });
	t.is(l.play, "free");
	t.deepEqual(l.free.notes.map((n) => [n.at, n.midi]), [[170, 76], [800, 72], [2100, 74]]);
	t.is(l.grid.bars, loop.grid.bars);
	// the tempo moved a little since the loop was cut: places scale to the loop's own length
	const s = layerClip(played, { from: 10700, period: 2330 * 1.01, pass0: 10000, loop });
	t.true(Math.abs(s.free.notes.find((n) => n.midi === 72).at - 800 / 1.01) < 2);
});

test("a solo over several passes keeps its own length, a whole number of base loops, in phase with the loop", async (t) => {
	const { layerClip, loopTracks } = await import("../src/lib/music/loop.js");
	const loop = loopClip(take, { from: 1000, to: 2810 }); // free, 2330 ms
	// the loop's first pass began at 10000; a solo from the second pass (12330) through the third
	const played = [{ on: 12400, off: 12500, midi: 72 }, { on: 14700, off: 14800, midi: 74 }, { on: 15000, off: 15100, midi: 76 }];
	const l = layerClip(played, { from: 12330, period: 2330, pass0: 10000, loop, passes: 2 });
	t.is(l.passes, 2);
	t.is(l.free.len, 4660);
	// 12400 is 2400 into a two-pass span from 10000; 14700 and 15000 wrap to 40 and 340
	t.deepEqual(l.free.notes.map((n) => [n.midi, n.at]), [[74, 40], [76, 340], [72, 2400]]); // counted from the loop's first pass, in a two-pass span
	const tracks = loopTracks([{ clip: loop }, { clip: l }], { loop, free: true, total: 16 });
	t.is(tracks[0].clips[0].len, 16);
	t.is(tracks[1].clips[0].len, 32);
});
