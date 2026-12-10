import test from "ava";
import { createTransport } from "../src/lib/audio/transport.js";
import { createPlayer } from "../src/lib/audio/player.js";
import { scheduleNextBeat, afterBeats, stepsForGap } from "../src/lib/audio/phrase-player.js";
import { recordTransport, tempoAt } from "../src/lib/store/recordings.js";

function fakeEnv(start = 1) {
	let now = start;
	let perf = start * 1000;
	let nextId = 1;
	const intervals = new Map();
	const timeouts = new Map();
	return {
		clock: {
			now: () => now,
			perfNow: () => perf,
			outputTimestamp: () => ({ contextTime: now, performanceTime: perf }),
			outputLatency: () => 0,
			setInterval: (fn, ms) => {
				const id = nextId++;
				intervals.set(id, { fn, ms });
				return id;
			},
			clearInterval: (id) => intervals.delete(id),
		},
		timers: {
			perfNow: () => perf,
			setTimeout: (fn, ms) => {
				const id = nextId++;
				timeouts.set(id, { fn, at: perf + Math.max(0, ms) });
				return id;
			},
			clearTimeout: (id) => timeouts.delete(id),
		},
		advance(sec) {
			now += sec;
			perf += sec * 1000;
			for (const t of [...intervals.values()]) t.fn();
			for (const [id, t] of [...timeouts]) {
				if (t.at <= perf + 0.001) {
					timeouts.delete(id);
					t.fn();
				}
			}
		},
	};
}

const phrasePlayer = (tr, timers) => {
	const p = createPlayer({ transport: tr, chain: () => null, ...timers });
	return { play: (spec, { onNoteOn, onNoteOff, onDone } = {}) => p.phrase(spec, { on: onNoteOn, off: onNoteOff, done: onDone }), stop: p.stopPhrase };
};

test("scale example with click on lands every note on a click beat over 16 beats and follows mid-phrase BPM change", (t) => {
	const env = fakeEnv(1);
	const clicks = [];
	const notes = [];
	const tr = createTransport({ clock: env.clock, onClickBeat: (time, info) => clicks.push({ time, beat: info.beat, bar: info.bar }) });
	const player = phrasePlayer(tr, env.timers);

	tr.setBpm(120); // 0.5 s / beat
	tr.setClick(true);
	// advance 0.2 s so we're mid-beat (not on beat 0) when the person taps Play
	for (let i = 0; i < 8; i++) env.advance(0.025);

	// 15-note C major scale up & down, looped over 16 beats (4 bars)
	const scale = [60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60];
	player.play(
		{ midi: scale, gap: 280, duration: 500, loop: true },
		{ onNoteOn: (midi, idx, time, info) => notes.push({ midi, idx, time, beat: info.beat, bpm: info.bpm }) },
	);

	// play 8 beats at 120 bpm, then change tempo mid-scale to 150 bpm and play 10 more beats
	for (let i = 0; i < 160; i++) env.advance(0.025);
	tr.setBpm(150);
	for (let i = 0; i < 180; i++) env.advance(0.025);

	t.true(notes.length >= 16, `expected >= 16 notes, got ${notes.length}`);
	// every single note's audio time matches a click beat time to < 1e-6 s
	for (const n of notes.slice(0, 16)) {
		const hit = clicks.find((c) => Math.abs(c.time - n.time) < 1e-6);
		t.truthy(hit, `note ${n.idx} at ${n.time} must land on a click beat`);
	}
	// tempo change took effect mid-phrase
	t.is(notes[0].bpm, 120);
	t.is(notes[15].bpm, 150);
	// 16th note (after the 1-beat rest on slot 15) wraps cleanly back to note 0
	t.is(notes[15].midi, 60);
	t.is(notes[15].idx, 0);
	player.stop();
});

test("quest-practice drill (scheduleNextBeat) advances on the next downbeat when click is on", (t) => {
	const env = fakeEnv(1);
	const clicks = [];
	const tr = createTransport({ clock: env.clock, onClickBeat: (time, info) => clicks.push({ time, beat: info.beat }) });
	tr.setBpm(120);
	tr.setClick(true);
	// advance to beat 1 (mid-bar)
	for (let i = 0; i < 24; i++) env.advance(0.025);

	let landed = null;
	scheduleNextBeat(tr, (time, info) => (landed = { time, beat: info.beat }), env.timers);
	for (let i = 0; i < 80; i++) env.advance(0.025);

	t.truthy(landed);
	t.is(landed.beat, 0, "drill round must land on beat 1 (downbeat)");
	t.truthy(clicks.find((c) => c.beat === 0 && Math.abs(c.time - landed.time) < 1e-6));
	tr.setClick(false);
});

test("afterBeats (ear-quiz) fires exactly 2 beats later on transport", (t) => {
	const env = fakeEnv(1);
	const clicks = [];
	const tr = createTransport({ clock: env.clock, onClickBeat: (time, info) => clicks.push({ time, beat: info.beat }) });
	tr.setBpm(120);
	tr.setClick(true);
	let firedAt = null;
	afterBeats(tr, 2, (time) => (firedAt = time), env.timers);
	for (let i = 0; i < 60; i++) env.advance(0.025);
	t.truthy(firedAt);
	t.truthy(clicks.find((c) => Math.abs(c.time - firedAt) < 1e-6));
	tr.setClick(false);
});

test("turning click on mid-phrase hands ownership to click when phrase ends", (t) => {
	const env = fakeEnv(1);
	const tr = createTransport({ clock: env.clock });
	const player = phrasePlayer(tr, env.timers);
	tr.setBpm(120);
	let done = false;
	player.play({ midi: [60, 64, 67], gap: 350 }, { onDone: () => (done = true) });
	t.true(tr.running);
	t.is(tr.owner, "phrase");
	tr.setClick(true);
	for (let i = 0; i < 100; i++) env.advance(0.025);
	t.true(done);
	t.true(tr.running, "click must keep running after phrase finishes");
	t.is(tr.owner, "click");
	tr.setClick(false);
});

test("recordTransport and tempoAt log and look up tempo and meter from transport", (t) => {
	const doc = { tempo: [], meter: [] };
	t.true(recordTransport(doc, 0, { bpm: 90, beats: 4 }));
	t.false(recordTransport(doc, 500, { bpm: 90, beats: 4 }));
	t.true(recordTransport(doc, 1200, { bpm: 120, beats: 4 }));
	t.true(recordTransport(doc, 2400, { bpm: 120, beats: 3 }));
	t.deepEqual(doc.tempo, [[0, 90], [1200, 120]]);
	t.deepEqual(doc.meter, [[0, 4, 4], [2400, 3, 4]]);
	t.deepEqual(tempoAt(doc, 500), { bpm: 90, beats: 4 });
	t.deepEqual(tempoAt(doc, 1500), { bpm: 120, beats: 4 });
	t.deepEqual(tempoAt(doc, 3000), { bpm: 120, beats: 3 });
	t.deepEqual(tempoAt(null, 0, { bpm: 108, beats: 3 }), { bpm: 108, beats: 3 });
	t.is(stepsForGap(0), 0);
	t.is(stepsForGap(120), 1);
	t.is(stepsForGap(280), 4);
});

test("countInClick: false skips woodblock during band count-in and clicks in phase on bar 0", (t) => {
	const env = fakeEnv(1);
	const clicks = [];
	const steps = [];
	const tr = createTransport({ clock: env.clock, onClickBeat: (time, info) => clicks.push({ time, bar: info.bar, beat: info.beat }) });
	tr.setBpm(120);
	tr.setClick(true);
	clicks.length = 0;
	tr.onStep((n, time, _dur, info) => info.onBeat && steps.push({ n, time, countIn: info.countIn }));
	tr.start({ owner: "band", countIn: 4, lead: 0.1, countInClick: false });
	for (let i = 0; i < 120; i++) env.advance(0.025); // 3 s -> 4 count-in beats + 2 bar-0 beats
	const countInSteps = steps.filter((s) => s.countIn);
	t.is(countInSteps.length, 4);
	// woodblock must NOT fire during count-in, and first woodblock matches step 0 (bar 0 beat 0)
	t.true(clicks.length >= 2);
	t.is(clicks[0].bar, 0);
	t.is(clicks[0].beat, 0);
	const bar0 = steps.find((s) => s.n === 0);
	t.true(Math.abs(clicks[0].time - bar0.time) < 1e-6);
	tr.stop("band");
	tr.setClick(false);
});
