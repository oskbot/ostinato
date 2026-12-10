import test from "ava";
import { createTransport } from "../src/lib/audio/transport.js";
import { createPlayer } from "../src/lib/audio/player.js";
import { replayProject, REPLAY_LEAD } from "../src/lib/music/loop.js";

/* a saved take's ▶ on the player: each note when it was played, on the keys (a sink), once */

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
const TAKE = [
	{ on: 1200, off: 1450, midi: 60, vel: 90, program: 33 },
	{ on: 1200, off: 1300, midi: 64, vel: 70, program: 33 },
	{ on: 1733.3, off: 1740, midi: 67, vel: 127 },
	{ on: 3017, off: 4100, midi: 72, vel: 50, program: 0 },
];

const run = ({ ride = false, bpm = 90 } = {}) => {
	const f = fakeClock();
	const tr = createTransport({ clock: f.clock });
	tr.setBpm(bpm);
	if (ride) tr.setClick(true);
	const p = createPlayer({ transport: tr, chain: () => ({ sound: { note() {}, drum() {} }, open() {}, close() {} }) });
	const heard = [];
	let t0 = null;
	let end = null;
	f.run(0.3);
	p.play(replayProject(TAKE, { bpm: tr.bpm, stepsPerBeat: tr.stepsPerBeat }), {
		owner: "replay",
		ride: true,
		quiet: true,
		lead: 0.02,
		sink: (n, _t, at) => heard.push({ at, midi: n.midi, vel: n.vel, program: n.program, ms: n.ms }),
		onPass: (t) => (t0 = t),
		onEnd: (t) => (end = t),
	});
	f.run(6);
	return { tr, heard, t0, end };
};

test("each note sounds when it was played, its sound, velocity and length kept", (t) => {
	const { heard, t0, end, tr } = run();
	t.is(heard.length, 4);
	for (const [i, n] of TAKE.entries()) {
		t.is(Math.round((heard[i].at - t0) * 1e6) / 1e3, Math.round((n.on - TAKE[0].on + REPLAY_LEAD) * 1e3) / 1e3);
		t.is(heard[i].midi, n.midi);
		t.is(heard[i].vel, n.vel);
		t.is(heard[i].program, n.program);
		t.is(heard[i].ms, Math.max(80, n.off - n.on));
	}
	// it ends half a second after the last note lets go (to a step), and lets go of the clock it started
	t.true(end - t0 >= (4100 - 1200 + REPLAY_LEAD + 500) / 1000);
	t.true(end - t0 < (4100 - 1200 + REPLAY_LEAD + 500) / 1000 + 0.4);
	t.false(tr.running);
	t.is(tr.bpm, 90, "the tempo is left as it was");
});

test("over a clock already going (the click), it rides it: same spacing, the clock left running", (t) => {
	const { heard, t0, tr } = run({ ride: true, bpm: 120 });
	t.is(heard.length, 4);
	t.is(Math.round((heard[3].at - heard[0].at) * 1e6), Math.round((3017 - 1200) * 1e3));
	t.true(heard[0].at - t0 > 0.29);
	t.true(tr.running);
	t.is(tr.owner, "click");
});
