import test from "ava";
import { createTransport, beatOfStep, MIN_BPM, MAX_BPM, DEFAULT_BPM, LOOKAHEAD, LATE_DROP } from "../src/lib/audio/transport.js";

function fakeClock(start = 10) {
	let now = start;
	let perf = start * 1000;
	let nextId = 1;
	const timers = new Map();
	return {
		clock: {
			now: () => now,
			perfNow: () => perf,
			outputTimestamp: () => ({ contextTime: now, performanceTime: perf }),
			outputLatency: () => 0,
			setInterval: (fn, ms) => {
				const id = nextId++;
				timers.set(id, { fn, ms });
				return id;
			},
			clearInterval: (id) => timers.delete(id),
		},
		advance(sec) {
			now += sec;
			perf += sec * 1000;
			for (const t of timers.values()) t.fn();
		},
		setNow(sec) {
			now = sec;
			perf = sec * 1000;
		},
		timers,
	};
}

test("look-ahead schedules steps on exact audio times and clicks on beats only", (t) => {
	const f = fakeClock(1);
	const clicks = [];
	const steps = [];
	const tr = createTransport({ clock: f.clock, onClickBeat: (time, info) => clicks.push({ time, beat: info.beat, bar: info.bar }) });
	tr.setBpm(120); // 0.5 s per beat, 0.125 s per 16th
	tr.onStep((n, time, dur, info) => steps.push({ n, time, dur, beat: info.beat, onBeat: info.onBeat }));
	tr.setClick(true); // starts with lead = 0.06 -> t0 = 1.06

	t.true(tr.running);
	t.is(tr.owner, "click");
	// at now = 1.0, horizon = 1.12 -> step 0 at 1.06 is scheduled; step 1 at 1.185 is not yet
	t.is(steps.length, 1);
	t.is(clicks.length, 1);
	t.is(clicks[0].beat, 0);
	t.true(Math.abs(clicks[0].time - 1.06) < 1e-9);

	// advance across one full 4/4 bar (2.0 s at 120 bpm) in 25 ms ticks
	for (let i = 0; i < 80; i++) f.advance(0.025);
	t.deepEqual(
		clicks.slice(0, 5).map((c) => c.beat),
		[0, 1, 2, 3, 0],
	);
	t.true(Math.abs(clicks[4].time - (1.06 + 2.0)) < 1e-9);
	t.is(clicks[4].bar, 1);

	tr.setClick(false);
	t.false(tr.running);
	t.is(f.timers.size, 0);
});

test("late-drop skips events more than 30 ms behind now (e.g. tab wake)", (t) => {
	const f = fakeClock(0);
	const clicks = [];
	const tr = createTransport({ clock: f.clock, onClickBeat: (time, info) => clicks.push({ time, beat: info.beat }) });
	tr.setBpm(120);
	tr.setClick(true); // t0 = 0.06, beat 0 scheduled immediately
	t.is(clicks.length, 1);

	// jump ahead 2 seconds without ticking: beats 1, 2, 3, 4 are > 30 ms late and must be dropped
	f.setNow(2.1);
	tr.tick();
	// only events within [now - LATE_DROP, now + LOOKAHEAD] survive (none here: beat 4 was 2.06 -> 40ms late; beat 5 is 2.56)
	t.is(clicks.length, 1);

	// advance to just before beat 5 (2.56)
	f.setNow(2.5);
	tr.tick();
	t.is(clicks.length, 2);
	t.is(clicks[1].beat, 1);
	t.true(Math.abs(clicks[1].time - 2.56) < 1e-9);
});

test("tempo change while running re-anchors seamlessly without burst or jump", (t) => {
	const f = fakeClock(0);
	const clicks = [];
	const tr = createTransport({ clock: f.clock, onClickBeat: (time, info) => clicks.push({ time, beat: info.beat }) });
	tr.setBpm(60); // 1.0 s/beat
	tr.setClick(true); // t0 = 0.06
	f.advance(0.56); // now = 0.56 -> exactly half a beat in (curBeat = 0.5)
	tr.setBpm(120); // 0.5 s/beat -> beat 1 should now land 0.25 s from now (at 0.81), not in the past
	const countBefore = clicks.length;
	tr.tick();
	t.is(clicks.length, countBefore); // no burst!
	f.advance(0.2); // now = 0.76, horizon = 0.88 -> beat 1 at 0.81 lands
	t.is(clicks.length, countBefore + 1);
	t.true(Math.abs(clicks.at(-1).time - 0.81) < 1e-9);
});

test("muted suppresses click audio and resumes cleanly on beat 1", (t) => {
	const f = fakeClock(0);
	const clicks = [];
	const tr = createTransport({ clock: f.clock, onClickBeat: (time, info) => clicks.push({ time, beat: info.beat }) });
	tr.setBpm(120);
	tr.setClick(true);
	t.is(clicks.length, 1);

	tr.setMuted(true);
	for (let i = 0; i < 40; i++) f.advance(0.025);
	t.is(clicks.length, 1); // completely silent while muted

	tr.setMuted(false);
	tr.tick();
	t.is(clicks.length, 2);
	t.is(clicks[1].beat, 0); // resumes on beat 1
});

test("swing offsets off-beat subdivisions accurately", (t) => {
	t.is(beatOfStep(0, 4, 0.5), 0);
	t.is(beatOfStep(2, 4, 0.5), 0.5);
	t.true(Math.abs(beatOfStep(2, 4, 2 / 3) - 2 / 3) < 1e-9);
	t.true(Math.abs(beatOfStep(4, 4, 2 / 3) - 1) < 1e-9);
});

test("tap tempo averages recent taps, clamps, and resets after 2 s", (t) => {
	const f = fakeClock(0);
	const tr = createTransport({ clock: f.clock });
	t.is(tr.bpm, DEFAULT_BPM);
	t.is(tr.tap(1000), null); // first tap
	t.is(tr.tap(1500), 120); // 500 ms -> 120 bpm
	t.is(tr.tap(2000), 120);
	// gap > 2 s resets
	t.is(tr.tap(5000), null);
	t.is(tr.tap(5750), 80); // 750 ms -> 80 bpm
	// clamp high and low
	t.is(tr.tap(9000), null);
	t.is(tr.tap(9050), MAX_BPM);
	tr.setBpm(10);
	t.is(tr.bpm, MIN_BPM);
	tr.setBpm(500);
	t.is(tr.bpm, MAX_BPM);
});

test("count-in schedules negative steps before bar 0 and audibleStep reports beat/phase", (t) => {
	const f = fakeClock(10);
	const seen = [];
	const tr = createTransport({ clock: f.clock });
	tr.setBpm(120); // 0.5 s/beat
	tr.onStep((n, _t, _d, info) => seen.push({ n, countIn: info.countIn, beat: info.beat }));
	tr.start({ owner: "test", countIn: 2, lead: 0.05 }); // 2 beats count-in -> t0 = 11.05, step -8 at 10.05
	t.is(seen[0].n, -8);
	t.true(seen[0].countIn);
	t.is(seen[0].beat, 2);

	f.setNow(11.15); // 0.1 s into beat 0 (phase 0.2)
	const pos = tr.audibleStep();
	t.is(pos.beat, 0);
	t.is(pos.bar, 0);
	t.false(pos.countIn);
	t.true(Math.abs(pos.phase - 0.2) < 1e-9);
});
