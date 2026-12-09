/*
  Shared transport & look-ahead scheduler on the Web Audio clock.
  Pure ES module: createTransport({ clock, onClickBeat }) takes an injectable
  clock so every timing rule is tested in Node with npx ava, no browser needed.

  The default `transport` singleton connects lazily to <piano-audio>'s
  AudioContext and plays a General MIDI woodblock click (76 high on beat 1,
  77 low on beats 2..N) through band/sounds.js.
*/
import { engine } from "../band/sounds.js";

export const MIN_BPM = 40;
export const MAX_BPM = 240;
export const DEFAULT_BPM = 90;
export const DEFAULT_BEATS = 4;
export const LOOKAHEAD = 0.12; // seconds ahead to schedule
export const TICK_MS = 25; // scheduler interval in ms
export const LATE_DROP = 0.03; // drop events more than 30 ms late
export const TAP_RESET_MS = 2000;

const CLICK_HIGH = 76; // GM Hi Wood Block (beat 1)
const CLICK_LOW = 77; // GM Low Wood Block (beats 2..N)
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** position in beats of step n (0 = downbeat after count-in), with swing on off-beats */
export function beatOfStep(n, stepsPerBeat = 4, swing = 0.5) {
	const beat = Math.floor(n / stepsPerBeat);
	const inBeat = n - beat * stepsPerBeat;
	if (stepsPerBeat % 2 === 0 && swing !== 0.5) {
		const half = stepsPerBeat / 2;
		const frac = inBeat < half ? (inBeat / half) * swing : swing + ((inBeat - half) / half) * (1 - swing);
		return beat + frac;
	}
	return beat + inBeat / stepsPerBeat;
}

export function createTransport({ clock = {}, onClickBeat = null, prepareAudio = null } = {}) {
	const clk = {
		now: () => (typeof performance !== "undefined" ? performance.now() / 1000 : 0),
		perfNow: () => (typeof performance !== "undefined" ? performance.now() : 0),
		outputTimestamp: () => null,
		outputLatency: () => 0,
		setInterval: (fn, ms) => setInterval(fn, ms),
		clearInterval: (id) => clearInterval(id),
		...clock,
	};

	let bpm = DEFAULT_BPM;
	let beats = DEFAULT_BEATS;
	let stepsPerBeat = 4;
	let swing = 0.5;
	let click = false;
	let muted = false;
	let running = false;
	let owner = null;
	let t0 = 0;
	let step = 0;
	let countSteps = 0;
	let countInClick = true;
	let timer = null;
	let taps = [];

	const stepSubs = new Set();
	const changeSubs = new Set();

	const state = () => ({ bpm, beats, stepsPerBeat, swing, click, muted, running, owner, t0 });
	const tell = () => {
		const s = state();
		for (const fn of changeSubs) fn(s);
	};

	const timeOf = (n) => t0 + beatOfStep(n, stepsPerBeat, swing) * (60 / bpm);

	const tick = () => {
		if (!running) return;
		const now = clk.now();
		const horizon = now + LOOKAHEAD;
		const stepsPerBar = beats * stepsPerBeat;
		while (timeOf(step) < horizon) {
			const n = step++;
			const t = timeOf(n);
			if (now - t > LATE_DROP) continue;
			const inBar = ((n % stepsPerBar) + stepsPerBar) % stepsPerBar;
			const onBeat = inBar % stepsPerBeat === 0;
			const beat = Math.floor(inBar / stepsPerBeat);
			const bar = Math.floor(n / stepsPerBar);
			const dur = timeOf(n + 1) - t;
			const info = { step: n, inBar, beat, bar, onBeat, countIn: n < 0, beats, bpm, swing };
			if (click && !muted && onBeat && (!info.countIn || countInClick)) onClickBeat?.(t, info);
			for (const fn of stepSubs) fn(n, t, dur, info);
		}
	};

	const start = ({ owner: nextOwner = "click", countIn = 0, lead = 0.06, countInClick: clickCount = true } = {}) => {
		prepareAudio?.();
		if (timer != null) clk.clearInterval(timer);
		owner = nextOwner;
		countInClick = !!clickCount;
		countSteps = Math.max(0, Math.round(countIn)) * stepsPerBeat;
		step = -countSteps;
		t0 = clk.now() + lead + (countSteps / stepsPerBeat) * (60 / bpm);
		running = true;
		timer = clk.setInterval(tick, TICK_MS);
		tick();
		tell();
	};

	const stop = (who = null) => {
		if (who != null && owner !== who) return;
		if (who != null && who !== "click" && click) {
			owner = "click";
			tell();
			return;
		}
		if (timer != null) {
			clk.clearInterval(timer);
			timer = null;
		}
		if (!running && owner == null) return;
		running = false;
		owner = null;
		tell();
	};

	const setBpm = (next) => {
		const v = clamp(Math.round(Number(next)), MIN_BPM, MAX_BPM);
		if (!Number.isFinite(v) || v === bpm) return bpm;
		if (running) {
			const now = clk.now();
			const curBeat = (now - t0) / (60 / bpm);
			bpm = v;
			t0 = now - curBeat * (60 / bpm);
		} else {
			bpm = v;
		}
		tell();
		return bpm;
	};

	const setBeats = (next) => {
		const v = clamp(Math.round(Number(next)), 1, 16);
		if (!Number.isFinite(v) || v === beats) return beats;
		beats = v;
		tell();
		return beats;
	};

	const setStepsPerBeat = (next) => {
		const v = clamp(Math.round(Number(next)), 1, 12);
		if (!Number.isFinite(v) || v === stepsPerBeat) return stepsPerBeat;
		stepsPerBeat = v;
		tell();
		return stepsPerBeat;
	};

	const setSwing = (next) => {
		const v = clamp(Math.round(Number(next) * 100) / 100, 0.5, 0.75);
		if (!Number.isFinite(v) || v === swing) return swing;
		swing = v;
		tell();
		return swing;
	};

	const setClick = (on) => {
		const v = !!on;
		if (v === click) return click;
		click = v;
		if (click && !running) {
			start({ owner: "click" });
			return click;
		}
		if (!click && running && owner === "click") {
			stop("click");
			return click;
		}
		tell();
		return click;
	};

	const setMuted = (on) => {
		const v = !!on;
		if (v === muted) return muted;
		muted = v;
		if (!muted && running && owner === "click") {
			// resume cleanly on beat 1 after yielding to another clock
			t0 = clk.now() + 0.06;
			step = 0;
		}
		tell();
		return muted;
	};

	const tap = (perfMs = clk.perfNow()) => {
		if (taps.length && perfMs - taps.at(-1) > TAP_RESET_MS) taps = [];
		taps.push(perfMs);
		if (taps.length > 5) taps.shift();
		if (taps.length < 2) return null;
		let sum = 0;
		for (let i = 1; i < taps.length; i++) sum += taps[i] - taps[i - 1];
		const avg = sum / (taps.length - 1);
		if (avg <= 0) return null;
		return setBpm(60000 / avg);
	};

	const audibleAt = (perfMs = clk.perfNow()) => {
		const ts = clk.outputTimestamp();
		if (ts && ts.performanceTime > 0) return ts.contextTime + (perfMs - ts.performanceTime) / 1000;
		return clk.now() - clk.outputLatency() + (perfMs - clk.perfNow()) / 1000;
	};

	const perfOf = (audioTime) => {
		const ts = clk.outputTimestamp();
		if (ts && ts.performanceTime > 0) return ts.performanceTime + (audioTime - ts.contextTime) * 1000;
		return clk.perfNow() + (audioTime - clk.now() + clk.outputLatency()) * 1000;
	};

	const audibleStep = (perfMs = clk.perfNow()) => {
		if (!running) return null;
		const heard = audibleAt(perfMs);
		const beatPos = (heard - t0) / (60 / bpm);
		if (beatPos < -countSteps / stepsPerBeat) return null;
		const beatIdx = Math.floor(beatPos);
		const beat = ((beatIdx % beats) + beats) % beats;
		const bar = Math.floor(beatIdx / beats);
		const phase = beatPos - beatIdx;
		return { step: Math.floor(beatPos * stepsPerBeat), beat, bar, beats, phase, countIn: beatPos < 0 };
	};

	const onStep = (fn) => (stepSubs.add(fn), () => stepSubs.delete(fn));
	const subscribe = (fn) => (changeSubs.add(fn), fn(state()), () => changeSubs.delete(fn));

	return {
		get bpm() { return bpm; },
		get beats() { return beats; },
		get stepsPerBeat() { return stepsPerBeat; },
		get swing() { return swing; },
		get click() { return click; },
		get muted() { return muted; },
		get running() { return running; },
		get owner() { return owner; },
		get t0() { return t0; },
		timeOf,
		tick,
		start,
		stop,
		setBpm,
		setBeats,
		setStepsPerBeat,
		setSwing,
		setClick,
		setMuted,
		tap,
		audibleAt,
		perfOf,
		audibleStep,
		onStep,
		subscribe,
	};
}

/* browser singleton: connects lazily to <piano-audio> and plays GM woodblock */
function createBrowserTransport() {
	let ctx = null;
	let out = null;
	let sound = null;
	let ownCtx = null;

	const ensureAudio = () => {
		if (typeof window === "undefined") return null;
		const pa = document.querySelector("piano-audio");
		const next = pa?.audioContext || (ownCtx ||= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }));
		if (next !== ctx) {
			ctx = next;
			out = ctx.createGain();
			if (pa?.mainGainNode) {
				out.connect(pa.mainGainNode);
			} else {
				const master = ctx.createGain();
				master.gain.value = 0.3;
				out.connect(master).connect(ctx.destination);
			}
			sound = engine(ctx, out);
		}
		if (ctx.state === "suspended") ctx.resume().catch(() => {});
		return ctx;
	};

	return createTransport({
		clock: {
			now: () => (ctx ? ctx.currentTime : typeof performance !== "undefined" ? performance.now() / 1000 : 0),
			outputTimestamp: () => ctx?.getOutputTimestamp?.() || null,
			outputLatency: () => ctx?.outputLatency || ctx?.baseLatency || 0,
		},
		prepareAudio: ensureAudio,
		onClickBeat: (t, info) => {
			if (!sound) ensureAudio();
			if (!sound) return;
			sound.drum(info.beat === 0 ? CLICK_HIGH : CLICK_LOW, t, info.beat === 0 ? 0.85 : 0.55);
		},
	});
}

export const transport = createBrowserTransport();
