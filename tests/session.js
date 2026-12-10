import test from "ava";
import { windowNotes } from "../src/lib/audio/session.js";
import { quantise } from "../src/lib/music/clip.js";
import { layerClip } from "../src/lib/music/loop.js";

/* one recorder: what the Sketchpad and home's layer record is a window on the take, the same notes as their own capture was */

const round = (ms) => Math.round(ms * 10) / 10;
/* the take as store/recordings.js keeps it (its onNote, own notes only): the reference */
function takeOf(events, origin) {
	const notes = [];
	const held = new Map();
	for (const { type, midi, t, vel } of events) {
		const at = round(t - origin);
		const was = held.get(midi);
		if (was) {
			was.off = Math.max(at, was.on + 1);
			held.delete(midi);
		}
		if (type === "noteon") {
			const n = { on: at, midi, vel: vel || 100 };
			notes.push(n);
			held.set(midi, n);
		}
	}
	// an app note between (a loop's), never recorded as yours
	notes.push({ on: round(events[2].t - origin), off: round(events[2].t - origin) + 100, midi: 99, vel: 100, source: "app" });
	notes.sort((a, b) => a.on - b.on);
	return { origin, tracks: [{ notes }] };
}
/* the Sketchpad's own capture before the session (sketch-pad-play.js onNote, take), the reference */
function sketchCapture(events, downPerf, at) {
	const played = [];
	const held = new Map();
	for (const { type, midi, t, vel } of events) {
		const ms = t - downPerf;
		const was = held.get(midi);
		if (was) played.push({ midi, on: was.on, off: ms, vel: was.vel });
		held.delete(midi);
		if (type === "noteon") held.set(midi, { on: ms, vel: vel || 100 });
	}
	return [...played, ...[...held].map(([midi, h]) => ({ midi, on: h.on, off: Math.max(at, h.on + 1), vel: h.vel }))];
}

// perf ms; whole ms so the take's 0.1 ms rounding changes nothing
const EVENTS = [
	{ type: "noteon", midi: 48, t: 5000, vel: 80 }, // before Record: not in the window
	{ type: "noteoff", midi: 48, t: 5200 },
	{ type: "noteon", midi: 60, t: 7100, vel: 90 },
	{ type: "noteon", midi: 64, t: 7105 },
	{ type: "noteoff", midi: 60, t: 7400 },
	{ type: "noteon", midi: 64, t: 7700, vel: 60 }, // again while held
	{ type: "noteoff", midi: 64, t: 7900 },
	{ type: "noteon", midi: 67, t: 8350, vel: 127 },
	{ type: "noteon", midi: 72, t: 9400 }, // still held at Stop
];
const CLIP = { bpm: 90, beats: 4, steps: 16, swing: 0.5 };

test("the Sketchpad's take from the session is what its own capture was, note for note and quantised", (t) => {
	const origin = 1234, from = 6000, downPerf = 6000 + 2667, stop = 9600;
	const own = sketchCapture(EVENTS.slice(2), downPerf, stop - downPerf);
	const take = takeOf(EVENTS, origin);
	const now = windowNotes(take, { from, at: stop }).map((n) => {
		const ms = (x) => x + origin - downPerf;
		return { midi: n.midi, on: ms(n.on), off: n.held ? Math.max(stop - downPerf, ms(n.on) + 1) : ms(n.off), vel: n.vel };
	});
	const key = (a) => a.map((n) => [n.midi, n.on, n.off, n.vel].join(":")).sort();
	t.deepEqual(key(now), key(own));
	t.deepEqual(quantise(now, CLIP), quantise(own, CLIP));
});

test("home's layer from the session is the layer its own cut of the take was", (t) => {
	const origin = 1234;
	const take = takeOf(EVENTS, origin);
	const loop = { play: "free", free: { len: 2400, notes: [] }, grid: { bpm: 90, beats: 4, steps: 16, bars: 1, notes: [] } };
	const r = { from: 7000 - origin, period: 2400, pass0: 6900 - origin };
	const close = 7000 + 2400 + 150;
	// before: every own note of the take, a held one ending now
	const before = take.tracks[0].notes.filter((n) => !n.source).map((n) => ({ ...n, off: n.off ?? close - origin }));
	const after = windowNotes(take, { from: 7000, at: close });
	t.deepEqual(layerClip(after, { ...r, loop }), layerClip(before, { ...r, loop }));
});

test("a window is the own notes that start in it; app notes and notes before it stay out", (t) => {
	const take = takeOf(EVENTS, 0);
	const w = windowNotes(take, { from: 7000, at: 8000 });
	t.deepEqual(w.map((n) => n.midi), [60, 64, 64]);
	t.true(w.every((n) => !n.held));
	t.true(windowNotes(take, { from: 9000, at: 9500 })[0].held);
	t.deepEqual(windowNotes(null, { from: 0, at: 1 }), []);
});
