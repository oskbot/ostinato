import test from "ava";
import { createTransport } from "../src/lib/audio/transport.js";
import { createPlayer } from "../src/lib/audio/player.js";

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

/* a chain that writes down every sound instead of making it */
const recorder = () => {
	const log = [];
	const state = { open: 0, close: 0 };
	const sound = {
		note: (program, midi, t, dur, level) => log.push(["note", program, midi, +t.toFixed(6), +dur.toFixed(6), +level.toFixed(6)]),
		drum: (key, t, level) => log.push(["drum", key, +t.toFixed(6), +level.toFixed(6)]),
	};
	return { log, state, chain: () => ({ sound, open: () => state.open++, close: () => state.close++ }) };
};

/* the Sketchpad's own loop before the player (sketch-pad-play.js along(), as it was), the reference */
function sketchAlong(transport, clips, c, sound) {
	const parts = clips.filter((x) => !x.muted).map((x) => ({ x, total: x.steps * x.bars, byStep: Map.groupBy(x.notes, (n) => n.step) }));
	return transport.onStep((n, t, _dur, info) => {
		if (n < 0) return;
		const sec = (60 / info.bpm) * (c.beats / c.steps);
		for (const { x, total, byStep } of parts)
			for (const note of byStep.get(n % total) || []) {
				const level = (note.vel ?? 100) / 127;
				if (x.drums) sound.drum(note.midi, t, level);
				else sound.note(x.program, note.midi, t, note.len * sec * 0.95, level);
			}
	});
}

const project = (clips, c) => ({
	bpm: c.bpm,
	beats: c.beats,
	stepsPerBeat: c.steps / c.beats,
	swing: c.swing,
	tracks: clips.map((x) => ({ program: x.program, drums: x.drums, muted: x.muted, clips: [{ len: x.steps * x.bars, notes: x.notes }] })),
});

const CLIPS = [
	{ bpm: 96, beats: 4, steps: 16, bars: 2, swing: 0.62, program: 0, notes: [{ step: 0, len: 16, midi: 60 }, { step: 0, len: 16, midi: 64, vel: 80 }, { step: 18, len: 2, midi: 62 }, { step: 23, len: 1, midi: 65, vel: 127 }] },
	{ bpm: 96, beats: 4, steps: 16, bars: 1, drums: true, notes: [{ step: 0, len: 1, midi: 36, vel: 110 }, { step: 4, len: 1, midi: 38 }, { step: 6, len: 1, midi: 42, vel: 40 }] },
	{ bpm: 96, beats: 4, steps: 16, bars: 3, program: 33, notes: [{ step: 5, len: 3, midi: 40 }, { step: 40, len: 4, midi: 43 }] },
	{ bpm: 96, beats: 4, steps: 16, bars: 1, program: 81, muted: true, notes: [{ step: 0, len: 4, midi: 72 }] },
];

const runBoth = (clips, c, { countIn = 0, sec = 7, bpmAt = null } = {}) => {
	const out = [];
	for (const which of ["old", "new"]) {
		const f = fakeClock();
		const tr = createTransport({ clock: f.clock });
		const r = recorder();
		tr.setBpm(c.bpm);
		tr.setBeats(c.beats);
		tr.setStepsPerBeat(Math.round(c.steps / c.beats));
		tr.setSwing(c.swing ?? 0.5);
		if (which === "old") {
			sketchAlong(tr, clips, c, r.chain().sound);
			tr.start({ owner: "sketch", countIn, lead: 0.08 });
		} else createPlayer({ transport: tr, chain: r.chain }).play(project(clips, c), { owner: "sketch", countIn, lead: 0.08 });
		f.run(sec / 2);
		if (bpmAt) tr.setBpm(bpmAt);
		f.run(sec / 2);
		out.push(r.log);
	}
	return out;
};

test("the Sketchpad's clips play note for note as they did: own lengths, swing, drums, muted left out", (t) => {
	const [old, now] = runBoth(CLIPS, CLIPS[0]);
	t.true(old.length > 15);
	t.deepEqual(now, old);
	t.false(now.some((x) => x[2] === 72), "the muted track stays silent");
});

test("a count-in stays silent, and a tempo change mid-loop is followed as before", (t) => {
	const [old, now] = runBoth(CLIPS, CLIPS[0], { countIn: 4, bpmAt: 120 });
	t.deepEqual(now, old);
});

test("12 steps in 3 beats: lengths counted on the clip's own steps", (t) => {
	const waltz = [{ bpm: 80, beats: 3, steps: 12, bars: 2, swing: 0.5, program: 0, notes: [{ step: 0, len: 12, midi: 57 }, { step: 13, len: 2, midi: 60 }] }];
	const [old, now] = runBoth(waltz, waltz[0]);
	t.deepEqual(now, old);
});

test("play opens the owner's output, takes the clock, stop lets both go", (t) => {
	const f = fakeClock();
	const tr = createTransport({ clock: f.clock });
	const r = recorder();
	const p = createPlayer({ transport: tr, chain: r.chain });
	p.play(project(CLIPS, CLIPS[0]), { owner: "sketch" });
	t.is(tr.owner, "sketch");
	t.true(tr.running);
	t.is(tr.bpm, 96);
	t.is(tr.swing, 0.62);
	t.is(r.state.open, 1);
	f.run(1);
	const heard = r.log.length;
	p.stop("sketch");
	t.false(tr.running);
	t.is(r.state.close, 1);
	f.run(2);
	t.is(r.log.length, heard, "nothing after stop");
	t.false(p.isPlaying("sketch"));
});

test("quiet leaves the transport as the caller set it; another owner's stop leaves ours alone", (t) => {
	const f = fakeClock();
	const tr = createTransport({ clock: f.clock });
	const r = recorder();
	const p = createPlayer({ transport: tr, chain: r.chain });
	tr.setBpm(70);
	p.play(project(CLIPS, CLIPS[0]), { owner: "sketch", quiet: true });
	t.is(tr.bpm, 70);
	p.stop("band");
	t.true(tr.running);
	t.true(p.isPlaying("sketch"));
});
