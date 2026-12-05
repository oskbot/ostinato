/*
  One voice engine for every General MIDI program. A patch is plain data
  (see gm-patches.js); makeVoice turns it into a small graph of Web Audio
  nodes for one note:

    sources (oscillators | a plucked-string buffer | modal partials | noise)
      -> [drive] -> [filter] -> amp -> [pan] -> out (the channel's bus)

  Every gain starts at zero and ends with a ramp, so notes never click.
  Pitch bend reaches every source through the channel's `bend` node
  (a ConstantSource, in cents) wired into each source's detune.
*/
import { pluck, rng, LOOPS } from "./gm-dsp.js";

export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/* ---------- per-context caches: waves, noise, shapers, plucked strings ---------- */
const caches = new WeakMap();
const cacheOf = (ctx) => {
	let c = caches.get(ctx);
	if (!c) caches.set(ctx, (c = { waves: new Map(), shapers: new Map(), plucks: new Map(), noise: null }));
	return c;
};

/* harmonic recipes for PeriodicWave: arrays of amplitudes for harmonics 1..n */
export const HARMONICS = {
	saw: (n = 32) => Array.from({ length: n }, (_, i) => 1 / (i + 1)),
	square: (n = 32) => Array.from({ length: n }, (_, i) => ((i + 1) % 2 ? 1 / (i + 1) : 0)),
	pulse: (duty = 0.25, n = 32) => Array.from({ length: n }, (_, i) => Math.abs(Math.sin(Math.PI * (i + 1) * duty)) / (i + 1)),
	// organ drawbars 16' 5⅓' 8' 4' 2⅔' 2' 1⅗' 1⅓' 1', each 0..8, played at half the note so 16' fits
	organ: (bars) => {
		const at = [1, 3, 2, 4, 6, 8, 10, 12, 16];
		const h = new Array(16).fill(0);
		String(bars).split("").forEach((b, i) => (h[at[i] - 1] += Number(b) / 8));
		return h;
	},
	// a hammer (or pick) striking at 1/`at` of the string leaves out every at-th harmonic
	strike: (at = 8, n = 28, tilt = 0.9) => Array.from({ length: n }, (_, i) => Math.abs(Math.sin((Math.PI * (i + 1)) / at)) / Math.pow(i + 1, tilt)),
	// odd harmonics strong, even ones faint: clarinet, hollow
	hollow: (even = 0.08, n = 24) => Array.from({ length: n }, (_, i) => ((i + 1) % 2 ? 1 : even) / (i + 1)),
	// many strong harmonics that fall slowly: brass, reeds, bowed strings
	rich: (tilt = 0.7, n = 32) => Array.from({ length: n }, (_, i) => 1 / Math.pow(i + 1, tilt)),
	// a strong fundamental with a few soft overtones: flutes, ocarina, whistles
	soft: (k = 0.25, n = 8) => Array.from({ length: n }, (_, i) => (i ? Math.pow(k, i) : 1)),
};

function waveOf(ctx, w) {
	if (w === "saw") return "sawtooth";
	if (w === "tri") return "triangle";
	if (w === "square" || w === "sine") return w;
	const { waves } = cacheOf(ctx);
	const key = typeof w === "string" ? w : w.join(",");
	if (!waves.has(key)) {
		let h = w;
		if (typeof w === "string") {
			const [kind, arg] = w.split(":");
			h = kind === "organ" ? HARMONICS.organ(arg) : HARMONICS[kind](arg === undefined ? undefined : Number(arg));
		}
		const real = new Float32Array(h.length + 1);
		const imag = new Float32Array(h.length + 1);
		h.forEach((a, i) => (imag[i + 1] = a));
		waves.set(key, ctx.createPeriodicWave(real, imag));
	}
	return waves.get(key);
}

function noiseBuffer(ctx) {
	const c = cacheOf(ctx);
	if (!c.noise) {
		const n = ctx.sampleRate * 2;
		const b = ctx.createBuffer(1, n, ctx.sampleRate);
		const d = b.getChannelData(0);
		const r = rng(99);
		for (let i = 0; i < n; i++) d[i] = r();
		c.noise = b;
	}
	return c.noise;
}

function shaperCurve(ctx, drive) {
	const { shapers } = cacheOf(ctx);
	const key = Math.round(drive * 100);
	if (!shapers.has(key)) {
		const k = 1 + drive * 30;
		const n = 1024;
		const curve = new Float32Array(n);
		for (let i = 0; i < n; i++) {
			const x = (i / (n - 1)) * 2 - 1;
			curve[i] = Math.tanh(k * x) / Math.tanh(k);
		}
		shapers.set(key, curve);
	}
	return shapers.get(key);
}

function loopBuffer(ctx, name) {
	const c = cacheOf(ctx);
	const key = "loop:" + name;
	if (!c.waves.has(key)) {
		const data = LOOPS[name](ctx.sampleRate);
		const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
		b.getChannelData(0).set(data);
		c.waves.set(key, b);
	}
	return c.waves.get(key);
}

const PLUCK_CACHE = 64;
function pluckBuffer(ctx, id, midi, opts) {
	const { plucks } = cacheOf(ctx);
	const key = id + ":" + midi;
	let hit = plucks.get(key);
	if (hit) {
		plucks.delete(key); // move to the end: most recently used
	} else {
		const { data, rate } = pluck(ctx.sampleRate, mtof(midi), opts);
		const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
		buffer.getChannelData(0).set(data);
		hit = { buffer, rate };
		if (plucks.size >= PLUCK_CACHE) plucks.delete(plucks.keys().next().value);
	}
	plucks.set(key, hit);
	return hit;
}

/* ---------- envelopes ---------- */
// attack to peak, then fall toward sustain (s = 0: fall away, a struck sound)
function adsr(param, t0, peak, { a = 0.005, d = 0.3, s = 1, hold = 0 }) {
	param.cancelScheduledValues(t0);
	param.setValueAtTime(0, t0);
	param.linearRampToValueAtTime(peak, t0 + Math.max(0.002, a));
	if (s < 1) param.setTargetAtTime(peak * s, t0 + Math.max(0.002, a) + hold, Math.max(0.005, d / 3));
}
// from wherever it is now, glide to silence; returns when it's quiet enough to stop
export function release(param, t, r) {
	if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
	else {
		param.cancelScheduledValues(t);
		param.setValueAtTime(param.value, t);
	}
	const tau = Math.max(0.004, r / 6);
	param.setTargetAtTime(0, t, tau);
	return t + tau * 7.5;
}

/* ---------- the voice ---------- */
/**
  Build one note. note: { midi, velocity (1..127), frequency? }
  chan: the channel's { bendCents, targets: Set of bent params, mod: vibrato node }
  returns { stop(t), kill(t), end: time it falls silent by itself (or Infinity), onended }
*/
export function makeVoice(ctx, out, patch, note, chan = {}) {
	const t0 = ctx.currentTime + 0.002;
	const midi = note.midi + (patch.transpose || 0);
	const f0 = note.frequency && !patch.transpose ? note.frequency : mtof(midi);
	const v = clamp((note.velocity ?? 100) / 127, 0.01, 1);
	const keyRatio = f0 / 261.63;
	const sources = [];
	const cleanups = [];
	// pitch: a source's detune is its own offset plus the channel's bend. The channel
	// sets bent sources directly (cheaper than wiring a node into every detune), and
	// wires its mod-wheel vibrato in only once the wheel has been moved.
	const bendNow = chan.bendCents || 0;
	const tune = (param, base = 0, env = patch.pitch) => {
		if (env) {
			param.setValueAtTime(base + bendNow + env.from, t0);
			param.setTargetAtTime(base + bendNow, t0 + (env.hold ?? 0), env.t);
			param.setValueAtTime(base + bendNow, t0 + (env.hold ?? 0) + env.t * 7); // and end the curve
		} else param.value = base + bendNow;
		if (!chan.targets) return;
		const target = { param, base };
		chan.targets.add(target);
		if (chan.mod) chan.mod.connect(param);
		cleanups.push(() => {
			chan.targets.delete(target);
			try {
				chan.mod?.disconnect(param);
			} catch (e) {}
		});
	};

	// the amp, and what comes after it
	const amp = ctx.createGain();
	amp.gain.value = 0;
	let tail = amp;
	if (patch.spread) {
		const pan = ctx.createStereoPanner();
		pan.pan.value = clamp((midi - 64) / 44, -1, 1) * patch.spread;
		amp.connect(pan);
		tail = pan;
	}
	tail.connect(out);

	// what feeds the amp: [drive] -> [filter]
	let input = amp;
	let filter = null;
	if (patch.filter) {
		const F = patch.filter;
		filter = ctx.createBiquadFilter();
		filter.type = F.type || "lowpass";
		filter.Q.value = F.q ?? 0.7;
		const base = clamp(F.f * Math.pow(keyRatio, F.track ?? 1) * (1 + (F.vel ?? 0.5) * (v - 0.7)), 30, ctx.sampleRate * 0.45);
		filter.frequency.setValueAtTime(base, t0);
		if (F.env) {
			const top = clamp(base * F.env, 30, ctx.sampleRate * 0.45);
			filter.frequency.linearRampToValueAtTime(top, t0 + (F.a ?? 0.005));
			const tau = Math.max(0.01, (F.d ?? 0.3) / 3);
			filter.frequency.setTargetAtTime(base, t0 + (F.a ?? 0.005), tau);
			filter.frequency.setValueAtTime(base, t0 + (F.a ?? 0.005) + tau * 7);
		}
		if (F.lfo) {
			const lfo = ctx.createOscillator();
			lfo.frequency.value = F.lfo.rate;
			const depth = ctx.createGain();
			depth.gain.value = F.lfo.depth * 1200; // octaves, as cents on the cutoff
			lfo.connect(depth).connect(filter.detune);
			sources.push(lfo);
		}
		filter.connect(input);
		input = filter;
	}
	// vowels and bodies: fixed resonances, whatever note is played
	for (const [hz, q, db] of patch.formants || []) {
		const pk = ctx.createBiquadFilter();
		pk.type = "peaking";
		pk.frequency.value = hz;
		pk.Q.value = q;
		pk.gain.value = db;
		pk.connect(input);
		input = pk;
	}
	if (patch.drive) {
		const shaper = ctx.createWaveShaper();
		shaper.curve = shaperCurve(ctx, patch.drive);
		const pre = ctx.createGain();
		pre.gain.value = 0.6 + v * 0.6;
		pre.connect(shaper).connect(input);
		input = pre;
	}

	// key-dependent decay for struck and plucked things: high notes die sooner
	const kd = patch.keyDecay ? Math.pow(1 / keyRatio, patch.keyDecay) : 1;
	const A = patch.amp || {};
	const ampEnv = { ...A, d: (A.d ?? 0.3) * (A.s === 0 || A.s < 0.05 ? kd : 1) };
	const velGain = 0.12 + 0.88 * Math.pow(v, 1.6);
	const peak = 0.35 * (patch.level ?? 1) * velGain;
	adsr(amp.gain, t0, peak, ampEnv);
	let end = Infinity;
	if ((A.s ?? 1) === 0) end = t0 + (A.a ?? 0.005) + (A.hold ?? 0) + ampEnv.d * 3;

	// vibrato LFO, shared by every source in this voice. It wobbles frequency (or
	// playback rate) in Hz rather than detune in cents: the same sound, and the
	// browser can skip a power of two per sample.
	let vib = null;
	const vibBy = new Map();
	const vibTo = (param, hz) => {
		if (!vib) return;
		if (!vibBy.has(hz)) {
			const g = ctx.createGain();
			g.gain.value = hz * (Math.pow(2, 1 / 1200) - 1); // one cent at this pitch, times the depth in cents
			vib.connect(g);
			vibBy.set(hz, g);
		}
		vibBy.get(hz).connect(param);
	};
	if (patch.vib) {
		const lfo = ctx.createOscillator();
		lfo.frequency.value = patch.vib.rate ?? 5.5;
		vib = ctx.createGain();
		vib.gain.setValueAtTime(0, t0);
		vib.gain.linearRampToValueAtTime(patch.vib.depth ?? 10, t0 + (patch.vib.delay ?? 0.3) + 0.01);
		lfo.connect(vib);
		sources.push(lfo);
	}
	if (patch.trem) {
		const lfo = ctx.createOscillator();
		lfo.type = patch.trem.w || "sine";
		lfo.frequency.value = patch.trem.rate;
		const g = ctx.createGain();
		g.gain.value = patch.trem.depth / 2;
		const trem = ctx.createGain();
		trem.gain.value = 1 - patch.trem.depth / 2;
		lfo.connect(g).connect(trem.gain);
		trem.connect(input);
		input = trem;
		sources.push(lfo);
	}

	// FM: one modulator into every carrier's frequency
	let fmOut = null;
	if (patch.fm) {
		const M = patch.fm;
		const mod = ctx.createOscillator();
		if (M.w) mod.type = M.w;
		mod.frequency.value = M.hz ?? f0 * M.r;
		const idx = ctx.createGain();
		const dev = (M.hz ?? f0 * M.r) * M.i * (0.35 + 0.65 * v) * Math.pow(1 / keyRatio, M.track ?? 0.3);
		idx.gain.setValueAtTime(0, t0);
		idx.gain.linearRampToValueAtTime(dev, t0 + (M.a ?? 0.002));
		if ((M.s ?? 1) < 1) idx.gain.setTargetAtTime(dev * (M.s ?? 0), t0 + (M.a ?? 0.002), Math.max(0.005, (M.d ?? 0.3) / 3));
		mod.connect(idx);
		if (!M.hz) tune(mod.detune, 0, null);
		if (!M.hz) vibTo(mod.frequency, f0 * M.r);
		sources.push(mod);
		fmOut = idx;
	}

	// oscillators
	for (const o of patch.osc || []) {
		const osc = ctx.createOscillator();
		const w = waveOf(ctx, o.w || "sine");
		typeof w === "string" ? (osc.type = w) : osc.setPeriodicWave(w);
		osc.frequency.value = o.hz ?? f0 * (o.r ?? 1) * (o.w?.startsWith?.("organ") ? 0.5 : 1);
		if (o.hz) osc.detune.value = o.d ?? 0;
		else tune(osc.detune, o.d ?? 0);
		if (!o.hz) vibTo(osc.frequency, osc.frequency.value);
		if (fmOut && !o.nofm) fmOut.connect(osc.frequency);
		let node = osc;
		if ((o.g ?? 1) !== 1 || o.decay) {
			const g = ctx.createGain();
			g.gain.value = o.g ?? 1;
			if (o.decay) {
				g.gain.setValueAtTime(o.g ?? 1, t0);
				g.gain.setTargetAtTime((o.g ?? 1) * (o.to ?? 0), t0, o.decay * kd / 3);
			}
			osc.connect(g);
			node = g;
		}
		node.connect(input);
		sources.push(osc);
	}

	// modal partials: inharmonic sines, each ringing on its own
	for (const [r, g, tau] of patch.modal || []) {
		if (f0 * r > ctx.sampleRate * 0.45) continue;
		const osc = ctx.createOscillator();
		osc.frequency.value = f0 * r;
		tune(osc.detune);
		const gn = ctx.createGain();
		gn.gain.setValueAtTime(0, t0);
		gn.gain.linearRampToValueAtTime(g, t0 + 0.002);
		gn.gain.setTargetAtTime(0, t0 + 0.002, (tau * kd) / 3);
		osc.connect(gn).connect(input);
		sources.push(osc);
		end = Math.max(end === Infinity ? 0 : end, t0 + tau * kd * 2.5);
	}

	// a plucked string, rendered once per key and kept
	if (patch.pluck) {
		const { buffer, rate } = pluckBuffer(ctx, patch.id, midi, patch.pluck);
		// a second course of strings, a few cents apart (dulcimer, 12-string)
		for (const cents of patch.pluck.course ? [0, patch.pluck.course] : [0]) {
			const src = ctx.createBufferSource();
			src.buffer = buffer;
			src.playbackRate.value = rate;
			tune(src.detune, cents, null);
			vibTo(src.playbackRate, rate);
			src.connect(input);
			sources.push(src);
		}
		const len = buffer.duration / rate;
		end = Math.min(end, t0 + len);
	}

	// a texture rendered once and looped (applause)
	if (patch.loop) {
		const src = ctx.createBufferSource();
		src.buffer = loopBuffer(ctx, patch.loop);
		src.loop = true;
		src.playbackRate.value = Math.pow(keyRatio, 0.15);
		src.connect(input);
		sources.push(src);
	}

	// noise: breath, bow, chiff, wind, surf
	if (patch.noise) {
		const N = patch.noise;
		const src = ctx.createBufferSource();
		src.buffer = noiseBuffer(ctx);
		src.loop = true;
		const nf = ctx.createBiquadFilter();
		nf.type = N.type || "bandpass";
		nf.frequency.value = clamp(N.hz ?? f0 * (N.r ?? 2), 20, ctx.sampleRate * 0.45);
		nf.Q.value = N.q ?? 1;
		if (N.sweep) {
			nf.frequency.setValueAtTime(nf.frequency.value, t0);
			nf.frequency.exponentialRampToValueAtTime(clamp(nf.frequency.value * N.sweep, 20, ctx.sampleRate * 0.45), t0 + (N.st ?? 1));
		}
		const ng = ctx.createGain();
		adsr(ng.gain, t0, N.g ?? 0.3, { a: N.a ?? 0.01, d: N.d ?? 0.1, s: N.s ?? 0.3 });
		src.connect(nf).connect(ng).connect(N.post ? amp : input);
		sources.push(src);
		src._offset = Math.random() * 1.5;
	}

	for (const s of sources) s.start(t0, s._offset || 0);
	if (end !== Infinity) for (const s of sources) s.stop(end + 0.05);

	let released = false;
	const fade = (t, r) => {
		const at = release(amp.gain, Math.max(t, t0 + 0.004), r);
		for (const s of sources) {
			try {
				s.stop(Math.min(at, end + 0.05));
			} catch (e) {}
		}
		voice.end = Math.min(end, at);
	};
	const voice = {
		end,
		onended: null,
		// key up (or pedal up): the note's own release; strings above the dampers ring on
		stop(t = ctx.currentTime) {
			if (released) return;
			released = true;
			const r = patch.undamped && midi >= patch.undamped ? Math.max(1.2, A.r ?? 0.25) : A.r ?? 0.25;
			fade(t, r);
		},
		// cut it, fast but without a click: voice stealing, all notes off
		kill(t = ctx.currentTime) {
			released = true;
			fade(t, 0.012);
		},
	};
	const last = sources[sources.length - 1];
	if (last) {
		last.onended = () => {
			cleanups.forEach((f) => f());
			try {
				tail.disconnect();
			} catch (e) {}
			voice.onended?.();
		};
	}
	return voice;
}

/* ---------- one-shot buffers (the drum kit) ---------- */
export function playBuffer(ctx, out, buffer, { gain = 0.35, velocity = 100, rate = 1, chan = {} } = {}) {
	const t0 = ctx.currentTime + 0.002;
	const v = clamp(velocity / 127, 0.01, 1);
	const src = ctx.createBufferSource();
	src.buffer = buffer;
	src.playbackRate.value = rate;
	const g = ctx.createGain();
	g.gain.value = gain * (0.1 + 0.9 * Math.pow(v, 1.4));
	src.connect(g).connect(out);
	src.start(t0);
	const end = t0 + buffer.duration / rate;
	const voice = {
		end,
		onended: null,
		stop() {}, // drums ring out
		kill(t = ctx.currentTime) {
			const at = release(g.gain, Math.max(t, t0 + 0.002), 0.03);
			try {
				src.stop(at);
			} catch (e) {}
			voice.end = Math.min(end, at);
		},
	};
	src.onended = () => {
		g.disconnect();
		voice.onended?.();
	};
	return voice;
}
