import test from "ava";
import { createTransport } from "../src/lib/audio/transport.js";
import { createPlayer } from "../src/lib/audio/player.js";
import { loopTracks } from "../src/lib/music/loop.js";

/* home's loop (scratch-loop.js) on the player, against its own scheduler before the player, call for call */

function fakeClock(start = 10) {
	let now = start;
	const timers = new Map();
	let id = 1;
	return {
		clock: {
			now: () => now,
			perfNow: () => now * 1000,
			outputTimestamp: () => ({ contextTime: now, performanceTime: now * 1000 }),
			outputLatency: () => 0,
			setInterval: (fn) => (timers.set(id, fn), id++),
			clearInterval: (i) => timers.delete(i),
		},
		run(sec, step = 0.025) {
			for (let t = 0; t < sec; t += step) {
				now += step;
				for (const fn of timers.values()) fn();
			}
		},
	};
}
const r6 = (x) => Math.round(x * 1e6) / 1e6;
const recorder = (log) => ({
	note: (program, midi, t, dur, level) => log.push(["note", program, midi, r6(t), r6(dur), r6(level)]),
	drum: (key, t, level) => log.push(["drum", key, r6(t), r6(level)]),
});

/* scratch-loop.js schedule() and its onStep, as they were before the player: the reference */
function oldLoop(tr, parts, { loop, free, total, program, drums }, sound, log) {
	const at = new Map();
	const put = (k, x) => (at.get(k) || at.set(k, []).get(k)).push(x);
	for (const { clip, program: p, drums: d } of parts) {
		if (free && clip.free) {
			const stepMs = loop.free.len / total;
			for (const n of clip.free.notes) {
				if (n.at >= loop.free.len) continue;
				const k = Math.min(total - 1, Math.floor(n.at / stepMs));
				put(k, { frac: (n.at - k * stepMs) / stepMs, steps: n.dur / stepMs, midi: n.midi, vel: n.vel, program: p, drums: d });
			}
		} else for (const n of clip.grid.notes) put(n.step % total, { frac: 0, steps: n.len, midi: n.midi, vel: n.vel, program: p, drums: d });
	}
	tr.onStep((k, t, _dur, info) => {
		if (k < 0) return;
		if (k % total === 0) log.push(["pass", r6(t)]);
		const sec = 60 / (info?.bpm || tr.bpm) / tr.stepsPerBeat;
		for (const n of at.get(k % total) || []) {
			const t2 = t + n.frac * sec;
			const dur = Math.max(0.05, n.steps * sec * 0.97);
			if (n.drums ?? drums) sound.drum(n.midi, t2, (n.vel ?? 100) / 127);
			else sound.note(n.program ?? program, n.midi, t2, dur, (n.vel ?? 100) / 127);
			log.push(["shown", n.midi, r6(t2), r6(dur)]);
		}
	});
	tr.start({ owner: "scratch-loop", lead: 0.08 });
}

const FREE = {
	free: { len: 2370, notes: [{ at: 0, dur: 180, midi: 60, vel: 90 }, { at: 412.5, dur: 30, midi: 64 }, { at: 999.9, dur: 600, midi: 67, vel: 127 }, { at: 2369, dur: 40, midi: 72 }, { at: 2400, dur: 40, midi: 74 }] },
	grid: { bpm: 90, beats: 4, steps: 16, bars: 1, notes: [{ step: 0, len: 2, midi: 60 }] },
};
const LAYER = { free: { len: 2370, notes: [{ at: 150, dur: 300, midi: 48 }, { at: 1777.7, dur: 1, midi: 55, vel: 50 }] }, grid: { notes: [] } };
const GRID = { grid: { bpm: 100, beats: 3, steps: 12, bars: 2, notes: [{ step: 0, len: 3, midi: 57 }, { step: 7, len: 1, midi: 60, vel: 70 }, { step: 25, len: 2, midi: 62 }] } };
const KIT = { grid: { notes: [{ step: 0, len: 1, midi: 36 }, { step: 6, len: 1, midi: 38, vel: 120 }] } };

const both = (parts, opts, setup, { bpmAt = null, sec = 8 } = {}) => {
	const out = [];
	for (const which of ["old", "new"]) {
		const f = fakeClock();
		const tr = createTransport({ clock: f.clock });
		setup(tr);
		const log = [];
		const sound = recorder(log);
		if (which === "old") oldLoop(tr, parts, opts, sound, log);
		else {
			const project = { bpm: tr.bpm, beats: tr.beats, stepsPerBeat: tr.stepsPerBeat, len: opts.total, tracks: loopTracks(parts, opts) };
			createPlayer({ transport: tr, chain: () => ({ sound, open() {}, close() {} }) }).play(project, {
				owner: "scratch-loop",
				lead: 0.08,
				quiet: true,
				fade: false,
				onPass: (t) => log.push(["pass", r6(t)]),
				onNote: (n, _tr, at, dur) => log.push(["shown", n.midi, r6(at), r6(dur)]),
			});
		}
		f.run(sec / 2);
		if (bpmAt) tr.setBpm(bpmAt);
		f.run(sec / 2);
		out.push(log);
	}
	return out;
};

test("a free loop with a layer: each note at its own ms, passes and what lands in the scratch, as before", (t) => {
	const parts = [{ clip: FREE }, { clip: LAYER, program: 33 }];
	const [old, now] = both(parts, { loop: FREE, free: true, total: 16, program: 4, drums: false }, (tr) => (tr.setBpm(101), tr.setStepsPerBeat(4), tr.setSwing(0.5)));
	t.true(old.filter((x) => x[0] === "note").length > 10);
	t.deepEqual(now, old);
});

test("a grid loop in 3, a drum layer and a layer on its own sound, through a tempo change", (t) => {
	const parts = [{ clip: GRID }, { clip: KIT, drums: true }, { clip: GRID, program: 81 }];
	const [old, now] = both(parts, { loop: GRID, free: false, total: 24, program: 0, drums: false }, (tr) => (tr.setBpm(100), tr.setBeats(3), tr.setStepsPerBeat(4)), { bpmAt: 140 });
	t.true(old.some((x) => x[0] === "drum"));
	t.deepEqual(now, old);
});

test("a loop played on the kit plays its notes as drums", (t) => {
	const [old, now] = both([{ clip: GRID }], { loop: GRID, free: false, total: 24, program: 0, drums: true }, (tr) => (tr.setBpm(100), tr.setBeats(3), tr.setStepsPerBeat(4)));
	t.true(now.every((x) => x[0] !== "note"));
	t.deepEqual(now, old);
});

test("update swaps what plays mid-loop without a restart", (t) => {
	const f = fakeClock();
	const tr = createTransport({ clock: f.clock });
	const log = [];
	const p = createPlayer({ transport: tr, chain: () => ({ sound: recorder(log), open() {}, close() {} }) });
	const opts = { loop: GRID, free: false, total: 24, program: 0, drums: false };
	const project = (parts) => ({ bpm: 100, beats: 3, stepsPerBeat: 4, len: 24, tracks: loopTracks(parts, opts) });
	p.play(project([{ clip: GRID }]), { owner: "scratch-loop" });
	f.run(2);
	const t0 = tr.t0;
	p.update("scratch-loop", project([{ clip: GRID }, { clip: KIT, drums: true }]));
	f.run(3);
	t.is(tr.t0, t0, "same clock, no restart");
	t.true(log.some((x) => x[0] === "drum"));
});

test("fade: false lets a stopped loop ring; the default fades it", (t) => {
	const f = fakeClock();
	const tr = createTransport({ clock: f.clock });
	let closed = 0;
	const p = createPlayer({ transport: tr, chain: () => ({ sound: recorder([]), open() {}, close: () => closed++ }) });
	const project = { bpm: 100, beats: 3, stepsPerBeat: 4, len: 24, tracks: [] };
	p.play(project, { owner: "a", fade: false });
	p.stop("a");
	t.is(closed, 0);
	p.play(project, { owner: "a" });
	p.stop("a");
	t.is(closed, 1);
});
