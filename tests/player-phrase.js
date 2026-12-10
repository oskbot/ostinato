import test from "ava";
import { createTransport } from "../src/lib/audio/transport.js";
import { createPlayer } from "../src/lib/audio/player.js";
import { stepsForGap } from "../src/lib/audio/phrase-player.js";

/* the dock's phrases (createPhrasePlayer, phrase-player.js before the player took it in) against player.phrase, call for call:
   what sounded (midi, idx, audio time, info) and when, on the fake clock, each fired at */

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
			setInterval: (fn) => (intervals.set(nextId, fn), nextId++),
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
		perf: () => perf,
		advance(sec) {
			now += sec;
			perf += sec * 1000;
			for (const fn of [...intervals.values()]) fn();
			for (const [id, t] of [...timeouts]) {
				if (t.at <= perf + 0.001) {
					timeouts.delete(id);
					t.fn();
				}
			}
		},
	};
}

/* the reference */
function createPhrasePlayer(transport, { setTimeout: setT = globalThis.setTimeout, clearTimeout: clearT = globalThis.clearTimeout, perfNow = () => (typeof performance !== "undefined" ? performance.now() : 0) } = {}) {
	let unsub = null;
	let ownStart = false;
	const timers = new Set();
	const active = new Map(); // key -> { midi, idx, onNoteOff }

	const schedule = (ms, fn) => {
		if (ms <= 1) return fn();
		const id = setT(() => {
			timers.delete(id);
			fn();
		}, ms);
		timers.add(id);
		return id;
	};

	const stop = () => {
		if (unsub) {
			unsub();
			unsub = null;
		}
		for (const id of timers) clearT(id);
		timers.clear();
		for (const [k, item] of active) {
			item.onNoteOff?.(item.midi, item.idx);
			active.delete(k);
		}
		if (ownStart) {
			ownStart = false;
			transport.stop("phrase");
		}
	};

	const play = ({ midi = [], gap = 0, duration = 1400, loop = false, stepSteps = null } = {}, { onNoteOn, onNoteOff, onDone } = {}) => {
		if (!midi.length) return;
		const perNote = stepSteps != null ? stepSteps : stepsForGap(gap);

		// simultaneous one-shot chord/note: play immediately without cutting overlapping one-shots (e.g. polyphonic scratch replay)
		if (perNote === 0 && !loop) {
			const now = transport.audibleAt();
			const tag = `${Date.now()}:${Math.random()}`;
			midi.forEach((m, i) => {
				const k = `${tag}:${i}`;
				active.set(k, { midi: m, idx: i, onNoteOff });
				onNoteOn?.(m, i, now, null);
				schedule(duration, () => {
					if (!active.has(k)) return;
					active.delete(k);
					onNoteOff?.(m, i, now + duration / 1000, null);
				});
			});
			schedule(duration, () => onDone?.());
			return;
		}
		stop();

		let startStep = null;
		let seqId = 0;

		const fireNote = (m, idx, t, info, gateMs) => {
			const delayMs = Math.max(0, transport.perfOf(t) - perfNow());
			const k = `${++seqId}:${idx}`;
			schedule(delayMs, () => {
				active.set(k, { midi: m, idx, onNoteOff });
				onNoteOn?.(m, idx, t, info);
			});
			schedule(delayMs + gateMs, () => {
				if (!active.has(k)) return;
				active.delete(k);
				onNoteOff?.(m, idx, t + gateMs / 1000, info);
			});
			return delayMs + gateMs;
		};

		const onStep = (n, t, _dur, info) => {
			const spb = transport.stepsPerBeat;
			const barSteps = info.beats * spb;
			const beatMs = 60000 / info.bpm;

			// simultaneous looped chord: fire all notes on each bar's beat 1 (or first beat)
			if (perNote === 0) {
				if (startStep === null) {
					if (!info.onBeat) return;
					startStep = n;
				}
				if ((n - startStep) % barSteps !== 0) return;
				const gateMs = Math.max(150, Math.round(barSteps * (beatMs / spb) * 0.9));
				midi.forEach((m, i) => fireNote(m, i, t, info, gateMs));
				return;
			}

			// timed sequence: align start to next beat (for >=1 beat spacing) or subdivision
			if (startStep === null) {
				const align = perNote >= spb ? spb : perNote;
				if (((n % align) + align) % align !== 0) return;
				startStep = n;
			}
			const offset = n - startStep;
			if (offset < 0 || offset % perNote !== 0) return;
			const slot = offset / perNote;
			const gateMs = Math.max(80, Math.round(perNote * (beatMs / spb) * 0.9));

			if (loop) {
				const loopSteps = Math.max(barSteps, Math.ceil((midi.length * perNote) / barSteps) * barSteps);
				const loopSlots = loopSteps / perNote;
				const idx = slot % loopSlots;
				if (idx < midi.length) fireNote(midi[idx], idx, t, info, gateMs);
				return;
			}

			if (slot < midi.length) {
				const endMs = fireNote(midi[slot], slot, t, info, gateMs);
				if (slot === midi.length - 1) {
					if (unsub) {
						unsub();
						unsub = null;
					}
					schedule(endMs, () => {
						if (ownStart) {
							ownStart = false;
							transport.stop("phrase");
						}
						onDone?.();
					});
				}
			}
		};

		unsub = transport.onStep(onStep);
		if (!transport.running) {
			ownStart = true;
			transport.start({ owner: "phrase", lead: 0.02 });
		}
	};

	return { play, stop };
}

const r6 = (x) => Math.round(x * 1e6) / 1e6;

/* each scenario is a list of [seconds, action]: play(spec) | stop | bpm(n) | other(owner) | click */
function run(which, script, { bpm = 100, running = false } = {}) {
	const env = fakeEnv(1);
	const tr = createTransport({ clock: env.clock });
	tr.setBpm(bpm);
	const p = which === "old" ? createPhrasePlayer(tr, env.timers) : (() => {
		const pl = createPlayer({ transport: tr, chain: () => null, ...env.timers });
		return { play: pl.phrase, stop: pl.stopPhrase };
	})();
	const log = [];
	const at = () => r6(env.perf());
	const out = (tag) => ({
		[which === "old" ? "onNoteOn" : "on"]: (m, i, t, info) => log.push([tag, "on", m, i, r6(t), info && [info.beat, info.bpm], at()]),
		[which === "old" ? "onNoteOff" : "off"]: (m, i, t, info) => log.push([tag, "off", m, i, t == null ? null : r6(t), info && [info.beat, info.bpm], at()]),
		[which === "old" ? "onDone" : "done"]: () => log.push([tag, "done", at(), tr.running, tr.owner]),
	});
	if (running) tr.start({ owner: "band", lead: 0.1 });
	let n = 0;
	for (const [sec, act] of script) {
		for (let t = 0; t < sec; t += 0.025) env.advance(0.025);
		if (act === "stop") p.stop();
		else if (act.bpm) tr.setBpm(act.bpm);
		else if (act.play) p.play(act.play, out(act.tag ?? `p${n++}`));
		log.push(["state", at(), tr.running, tr.owner]);
	}
	return log;
}

const same = (t, script, opts) => {
	const old = run("old", script, opts);
	const now = run("new", script, opts);
	t.true(old.some((x) => x[1] === "on"));
	t.deepEqual(now, old);
	return old;
};
const P = (play, tag) => ({ play, tag });

test("a lone chord sounds at once, and two overlap without cutting each other", (t) => {
	const log = same(t, [[0.3, P({ midi: [60, 64, 67] })], [0.4, P({ midi: [62, 65] })], [3, "stop"]]);
	t.is(log.filter((x) => x[1] === "off").length, 5);
});

test("a gap-150 phrase (16ths), gap-350 phrase (quarters), a gap-200 (8ths)", (t) => {
	same(t, [[0.13, P({ midi: [60, 62, 64, 65], gap: 150, duration: 300 })], [4, "stop"]]);
	same(t, [[0.31, P({ midi: [60, 62, 64, 65], gap: 350 })], [6, "stop"]]);
	same(t, [[0.07, P({ midi: [60, 62, 64], gap: 200 })], [4, "stop"]], { bpm: 77 });
});

test("a looped arpeggio across two bars, through a tempo change, then a stop mid-phrase", (t) => {
	const scale = [60, 62, 64, 65, 67, 69, 71, 72, 71];
	const log = same(t, [[0.2, P({ midi: scale, gap: 280, loop: true })], [4, { bpm: 150 }], [5, "stop"], [1, "stop"]]);
	t.true(log.filter((x) => x[1] === "on").length > 9);
});

test("a looped chord fires on each bar's first beat", (t) => {
	const log = same(t, [[0.3, P({ midi: [48, 55, 64], loop: true })], [7, { bpm: 130 }], [4, "stop"]]);
	t.true(log.filter((x) => x[1] === "on").length >= 6);
});

test("a phrase over a running transport owned by someone else rides it and never stops it", (t) => {
	const log = same(t, [[0.4, P({ midi: [60, 62, 64], gap: 350, tag: "x" })], [4, P({ midi: [60, 64], loop: true, gap: 280 })], [3, "stop"]], { running: true });
	t.true(log.filter((x) => x[0] === "state").every((x) => x[2] && x[3] === "band"));
});

test("alone it owns the clock as \"phrase\" and lets go after its last note, onDone included", (t) => {
	const log = same(t, [[0.1, P({ midi: [60, 62, 64], gap: 350 })], [5, "stop"]]);
	t.true(log.some((x) => x[1] === "done"));
	t.is(log.at(-1)[2], false);
});

test("a new phrase cuts the one before; stop sends noteoff for everything held", (t) => {
	const log = same(t, [[0.2, P({ midi: [60, 62, 64, 65], gap: 350 })], [1.2, P({ midi: [72, 74], gap: 350 })], [0.8, "stop"], [2, "stop"]]);
	t.true(log.some((x) => x[1] === "off"));
});

test("a phrase asked with stepSteps, and an empty one that does nothing", (t) => {
	same(t, [[0.1, P({ midi: [60, 62, 64], stepSteps: 2 })], [0.1, P({ midi: [] })], [4, "stop"]]);
	t.is(stepsForGap(0), 0);
});

test("swap: a running loop plays the new notes from its next pass, same beat grid, no gap; with no loop nothing starts", (t) => {
	const env = fakeEnv(1);
	const tr = createTransport({ clock: env.clock });
	tr.setBpm(120);
	const p = createPlayer({ transport: tr, chain: () => null, ...env.timers });
	const heard = [];
	p.swap([72]);
	t.false(tr.running, "no loop, nothing starts");
	p.phrase({ midi: [60, 62, 64], gap: 350, loop: true }, { on: (m, i, at) => heard.push([m, r6(at)]) });
	for (let i = 0; i < 60; i++) env.advance(0.025); // 1.5 s: the first pass is under way
	p.swap([65, 67]);
	for (let i = 0; i < 160; i++) env.advance(0.025);
	p.stopPhrase();
	const mids = heard.map((h) => h[0]);
	const at = mids.indexOf(65);
	t.is(at, 3, "the new notes start at a pass: " + mids.join(" "));
	t.deepEqual(mids.slice(0, at).filter((m) => m !== 60 && m !== 62 && m !== 64), []);
	t.true(mids.slice(at).every((m) => m === 65 || m === 67));
	// the beat grid is the old one: every onset a half second apart
	t.true(heard.every((h, i) => !i || Math.abs(h[1] - heard[i - 1][1] - 0.5) < 1e-6 || h[1] - heard[i - 1][1] > 0.5));
});
