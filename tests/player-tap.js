import test from "ava";
import { createTransport } from "../src/lib/audio/transport.js";
import { createPlayer, tapProject } from "../src/lib/audio/player.js";
import { hitsAt, parseRows } from "../src/lib/music/patterns.js";

/* <beat-tap>'s onStep (before the player took it) against player.play(tapProject), call for call:
   every drum (key, audio time, level), every count-in cue and the go, and what the transport does at the end */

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

/* the reference: beat-tap.js start(), the onStep body as it was, with fake sound and cue */
function oldTap(tr, { rows, beats, bars }, sound, log) {
	const S = beats * 4;
	const un = tr.onStep((n, t) => {
		if (n < 0) {
			if ((n + S) % 4) return;
			const beat = (n + S) / 4;
			sound.drum(beat ? 77 : 76, t, beat ? 0.55 : 0.85);
			log.push(["count", beat + 1, r6(t)]);
			return;
		}
		if (n >= bars * S) return;
		const inBar = n % S;
		if (rows) for (const h of hitsAt(rows, inBar)) sound.drum(h.key, t, h.level);
		else if (inBar % 4 === 0) sound.drum(inBar ? 77 : 76, t, inBar ? 0.55 : 0.85);
		if (n === 0) log.push(["go", r6(t)]);
	});
	tr.start({ owner: "tap", countIn: beats, lead: 0.1, countInClick: false });
	return () => (un(), tr.stop("tap"));
}

/* the go cue is told before the step's drums now, after them in the reference: a cue makes no sound, so sounds and cues are compared each in order */
const sounds = (log) => log.filter((x) => x[0] === "drum");
const cues = (log) => log.filter((x) => x[0] !== "drum");
const same = (t, now, old) => (t.deepEqual(sounds(now), sounds(old)), t.deepEqual(cues(now), cues(old)));

const both = (spec, { bpmAt = null, stopAt = null, sec = 12 } = {}) => {
	const out = [];
	for (const which of ["old", "new"]) {
		const f = fakeClock();
		const tr = createTransport({ clock: f.clock });
		tr.setBpm(spec.bpm || 100);
		tr.setBeats(spec.beats);
		tr.setStepsPerBeat(4);
		const log = [];
		const sound = { drum: (k, t, l) => log.push(["drum", k, r6(t), r6(l)]), note() {} };
		let stop;
		if (which === "old") stop = oldTap(tr, spec, sound, log);
		else
			stop = createPlayer({ transport: tr, chain: () => ({ sound, open() {}, close() {} }) }).play(tapProject(spec.rows, spec.beats, spec.bars), {
				owner: "tap",
				countIn: spec.beats,
				countInClick: false,
				lead: 0.1,
				quiet: true,
				fade: false,
				onCount: (beat, t) => log.push(["count", beat + 1, r6(t)]),
				onPass: (t) => log.push(["go", r6(t)]),
			});
		f.run(sec / 2);
		if (bpmAt) tr.setBpm(bpmAt);
		f.run(sec / 2);
		log.push(["end", tr.running, tr.owner]);
		if (stopAt !== null) (stop(), log.push(["stopped", tr.running, tr.owner]));
		out.push(log);
	}
	return out;
};

test("a backbeat, 4 beats, 2 bars: count-in, drums at their levels, nothing after the last bar", (t) => {
	const [old, now] = both({ rows: parseRows("36:X.......X......."), beats: 4, bars: 2 });
	t.true(old.some((x) => x[0] === "drum" && x[1] === 36));
	t.is(old.filter((x) => x[0] === "drum" && x[1] !== 76 && x[1] !== 77).length, 4);
	same(t, now, old);
});

test("a kit with an accent and a ghost, 3 beats, through a tempo change", (t) => {
	const rows = parseRows("36:X..x..o...x.....\n42:xxxxxxxxxxxx");
	const [old, now] = both({ rows, beats: 3, bars: 3 }, { bpmAt: 140 });
	t.true(old.length > 20);
	same(t, now, old);
});

test("no rows: the woodblock click on every beat, 76 high then 77, in 3 and in 4", (t) => {
	for (const beats of [4, 3]) {
		const [old, now] = both({ rows: null, beats, bars: 2 });
		t.is(old.filter((x) => x[0] === "drum").length, beats * 3, "a bar counted in plus two");
		same(t, now, old);
	}
});

test("a stop mid-way, and the end after the bars", (t) => {
	const [old, now] = both({ rows: null, beats: 4, bars: 4 }, { stopAt: 1, sec: 4 });
	same(t, now, old);
	t.deepEqual(now.at(-1), ["stopped", false, null]);
});

test("hit: one sound now on its owner's output", (t) => {
	const f = fakeClock();
	const tr = createTransport({ clock: f.clock });
	const log = [];
	const p = createPlayer({ transport: tr, chain: () => ({ sound: { drum: (...a) => log.push(a) }, now: () => 7, open() {}, close() {} }) });
	p.hit("tap", { drum: 38, level: 0.9 });
	t.deepEqual(log, [[38, 7, 0.9]]);
});
