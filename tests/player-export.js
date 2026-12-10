import test from "ava";
import { writeMidi, ticks, PPQ } from "../src/lib/music/midi-file.js";
import { exportSpec } from "../src/lib/music/export.js";

/* the two spec() bodies and fromGrid / fromLoop as they were (save-midi.js, sketch-pad-play.js, scratch-loop.js), with their
   store calls replaced by plain inputs, against exportSpec: the same bytes in the .mid, the same lengthTicks for the audio */

const perStep = (c) => PPQ / (c.steps / c.beats);
const fromGrid = (clips, names) =>
	clips.map((c, i) => ({
		name: names[i],
		program: c.program ?? 0,
		drums: !!c.drums,
		notes: c.notes.map((n) => ({ tick: Math.round(n.step * perStep(c)), dur: Math.max(1, Math.round(n.len * perStep(c))), midi: n.midi, vel: n.vel ?? 100 })),
	}));
function fromLoop(loop, layers, bpm) {
	const part = (clip) =>
		loop.play === "free"
			? clip.free.notes.map((n) => ({ tick: ticks(n.at, bpm), dur: Math.max(1, ticks(n.dur, bpm)), midi: n.midi, vel: n.vel ?? 100 }))
			: clip.grid.notes.map((n) => ({ tick: Math.round(n.step * perStep(loop.grid)), dur: Math.max(1, Math.round(n.len * perStep(loop.grid))), midi: n.midi, vel: n.vel ?? 100 }));
	return [{ program: loop.program ?? 0, drums: !!loop.drums, notes: part(loop) }, ...layers.map((t) => ({ name: t.name, program: t.prog?.[0]?.[1] ?? 0, drums: !!t.clips[0].drums, notes: part(t.clips[0]) }))];
}

/* sketch-pad-play.js spec(): this.all(), this.clip, trackName(i), builtin title */
const oldSketch = (clips, c, title) => {
	const names = clips.map((_, i) => `Track ${i + 1}`);
	const lengthTicks = Math.max(...clips.map((x) => x.steps * x.bars)) * perStep(c);
	return { name: title, bpm: c.bpm, beats: c.beats, tracks: fromGrid(clips, names), lengthTicks };
};
const newSketch = (clips, c, title) =>
	exportSpec({ name: title, bpm: c.bpm, beats: c.beats, tracks: clips.map((x, i) => ({ name: `Track ${i + 1}`, program: x.program, drums: x.drums, grid: x })), pass: { steps: Math.max(...clips.map((x) => x.steps * x.bars)), grid: c } });

/* scratch-loop.js spec(): e is the effective loop, layers as layersOf gave them (edited versions already chosen) */
const oldLoop = ({ e, l, layers, bpm, beats, dock = { program: 4 }, name = "Loop" }) => {
	const tracks = fromLoop({ ...e, program: e !== l ? e.program : l.program ?? dock.program, drums: e !== l ? e.drums : !!l.drums }, layers.filter((t) => !t.clips[0].muted), bpm);
	tracks[0].name = "Loop";
	const lengthTicks = e.play === "free" ? ticks(e.free.len, bpm) : Math.round(e.grid.steps * e.grid.bars * (PPQ / (e.grid.steps / e.grid.beats)));
	return { name, bpm, beats, tracks, lengthTicks };
};
const newLoop = ({ e, l, layers, bpm, beats, dock = { program: 4 }, name = "Loop" }) => {
	const free = e.play === "free";
	const of = (clip, nm, program, drums) => ({ name: nm, program, drums, ...(free ? { free: clip.free } : { grid: { steps: e.grid.steps, beats: e.grid.beats, notes: clip.grid.notes } }) });
	const tracks = [
		of(e, "Loop", e !== l ? e.program : l.program ?? dock.program, e !== l ? e.drums : !!l.drums),
		...layers.filter((t) => !t.clips[0].muted).map((t) => of(t.clips[0], t.name, t.prog?.[0]?.[1], t.clips[0].drums)),
	];
	return exportSpec({ name, bpm, beats, tracks, pass: free ? { ms: e.free.len } : { steps: e.grid.steps * e.grid.bars, grid: e.grid, round: true } });
};

const bytes = (spec) => [...writeMidi(spec)];
const same = (t, a, b) => {
	t.deepEqual(bytes(b), bytes(a));
	t.is(b.lengthTicks, a.lengthTicks);
	t.is(b.bpm, a.bpm);
	t.is(b.beats, a.beats);
	t.is(b.tracks.length, a.tracks.length);
	t.true(a.tracks.reduce((n, x) => n + x.notes.length, 0) > 3);
};

test("a 2-clip Sketchpad with drums, swing and a muted track", (t) => {
	const clips = [
		{ bpm: 96, beats: 4, steps: 16, bars: 2, swing: 0.6, program: 33, notes: [{ step: 0, len: 2, midi: 40 }, { step: 7, len: 1, midi: 43, vel: 80 }, { step: 20, len: 3, midi: 45 }] },
		{ bpm: 96, beats: 4, steps: 16, bars: 1, drums: true, notes: [{ step: 0, len: 1, midi: 36, vel: 120 }, { step: 4, len: 1, midi: 38 }, { step: 8, len: 1, midi: 36 }] },
		{ bpm: 96, beats: 4, steps: 16, bars: 1, muted: true, program: 5, notes: [{ step: 3, len: 1, midi: 60 }] },
	];
	same(t, oldSketch(clips, clips[0], "Song"), newSketch(clips, clips[0], "Song"));
	// an odd grid: a length that isn't whole ticks stays as it was
	const odd = [{ bpm: 100, beats: 4, steps: 7, bars: 3, notes: [{ step: 1, len: 2, midi: 60 }, { step: 6, len: 1, midi: 62 }, { step: 9, len: 1, midi: 64 }, { step: 15, len: 1, midi: 65 }] }, { bpm: 100, beats: 4, steps: 16, bars: 2, notes: [{ step: 2, len: 2, midi: 48 }] }];
	const a = oldSketch(odd, odd[0], "Odd");
	same(t, a, newSketch(odd, odd[0], "Odd"));
	t.not(a.lengthTicks, Math.round(a.lengthTicks));
});

const FREE = (extra = {}) => ({ play: "free", grid: { bpm: 90, beats: 4, steps: 16, bars: 1, notes: [{ step: 0, len: 2, midi: 60 }] }, free: { len: 2370, notes: [{ at: 0, dur: 180, midi: 60, vel: 90 }, { at: 412.5, dur: 30, midi: 64 }, { at: 999.9, dur: 600, midi: 67, vel: 127 }, { at: 2369, dur: 1, midi: 72 }] }, ...extra });
const layer = (name, clip, prog, muted) => ({ name, prog, clips: [{ ...clip, muted }] });

test("a free loop with two layers, one of them edited, one muted", (t) => {
	const l = FREE({ program: 4 });
	const edited = FREE({ program: 19, drums: false });
	const lay = [
		layer("Layer 1", { free: { len: 2370, notes: [{ at: 150, dur: 300, midi: 48 }, { at: 1777.7, dur: 1, midi: 55, vel: 50 }] }, grid: { notes: [] } }, [[0, 33]]),
		layer("Layer 2", { drums: true, free: { len: 2370, notes: [{ at: 600, dur: 20, midi: 38 }] }, grid: { notes: [] } }, undefined),
		layer("Layer 3", { free: { len: 2370, notes: [{ at: 1, dur: 1, midi: 50 }] }, grid: { notes: [] } }, [[0, 8]], true),
	];
	for (const e of [l, edited]) {
		const input = { e, l, layers: lay, bpm: 101, beats: 4 };
		same(t, oldLoop(input), newLoop(input));
	}
	const a = oldLoop({ e: l, l, layers: lay, bpm: 101, beats: 4 });
	t.is(a.tracks.length, 3, "the muted layer is left out");
	t.is(a.tracks[0].name, "Loop");
	t.is(a.lengthTicks, ticks(2370, 101));
});

test("a click loop in 3/4 on its grid, a layer on it, and a loop on the dock's sound", (t) => {
	const grid = { bpm: 100, beats: 3, steps: 12, bars: 2, notes: [{ step: 0, len: 3, midi: 57 }, { step: 7, len: 1, midi: 60, vel: 70 }, { step: 20, len: 2, midi: 62 }] };
	const l = { play: "grid", grid };
	const lay = [layer("Layer 1", { grid: { notes: [{ step: 0, len: 1, midi: 36 }, { step: 6, len: 1, midi: 38 }] }, drums: true }, undefined)];
	const input = { e: l, l, layers: lay, bpm: 100, beats: 3 };
	const a = oldLoop(input);
	same(t, a, newLoop(input));
	t.is(a.lengthTicks, Math.round(12 * 2 * (PPQ / 4)));
	t.is(a.tracks[0].program, 4);
});
