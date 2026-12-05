/*
  Sounds worked out sample by sample in plain JS, rendered once into a
  Float32Array and then played from a buffer. Used where a graph of
  Web Audio nodes would cost more each note than a buffer does:
  plucked strings (Karplus–Strong) and the GM drum kit.
  No DOM and no AudioContext here, so it runs in node tests too.
*/

/* a small seeded noise, so the same drum sounds the same every time */
export const rng = (seed = 1) => {
	let s = seed >>> 0 || 1;
	return () => {
		s ^= s << 13;
		s ^= s >>> 17;
		s ^= s << 5;
		return ((s >>> 0) / 4294967296) * 2 - 1;
	};
};

/* biquad as in the RBJ cookbook, run over an array in place */
export function biquad(x, sr, type, freq, q = 0.707, gainDb = 0) {
	const w = (2 * Math.PI * Math.min(freq, sr * 0.45)) / sr;
	const cos = Math.cos(w);
	const alpha = Math.sin(w) / (2 * q);
	const A = Math.pow(10, gainDb / 40);
	let b0, b1, b2, a0, a1, a2;
	if (type === "lowpass") [b0, b1, b2, a0, a1, a2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
	else if (type === "highpass") [b0, b1, b2, a0, a1, a2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
	else if (type === "bandpass") [b0, b1, b2, a0, a1, a2] = [alpha, 0, -alpha, 1 + alpha, -2 * cos, 1 - alpha];
	else if (type === "peaking") [b0, b1, b2, a0, a1, a2] = [1 + alpha * A, -2 * cos, 1 - alpha * A, 1 + alpha / A, -2 * cos, 1 - alpha / A];
	else throw new Error("biquad: " + type);
	b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
	let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
	for (let i = 0; i < x.length; i++) {
		const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
		x2 = x1; x1 = x[i]; y2 = y1; y1 = y;
		x[i] = y;
	}
	return x;
}

const exp = (t, tau) => Math.exp(-t / tau);

/* fade the first and last few ms so a buffer never starts or ends on a step */
export function edges(x, sr, inMs = 0.5, outMs = 8) {
	const a = Math.max(1, Math.floor((inMs / 1000) * sr));
	const b = Math.max(1, Math.floor((outMs / 1000) * sr));
	for (let i = 0; i < a && i < x.length; i++) x[i] *= i / a;
	for (let i = 0; i < b && i < x.length; i++) x[x.length - 1 - i] *= i / b;
	return x;
}

export function normalize(x, peak = 0.9) {
	let m = 0;
	for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
	if (m > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / m;
	return x;
}

/*
  Karplus–Strong plucked string. The delay line is a whole number of samples
  long; play the buffer at `rate` to land exactly on `freq`.
  - decay: seconds to fall 60 dB at 220 Hz (shorter up high, as strings do)
  - bright: 0..1, how sharp the pluck is (pick vs finger)
  - pick: 0..0.5, where on the string it is plucked (a comb in the spectrum)
  - stretch: 0..1 brightness of the loop filter, high holds treble longer
  - buzz: 0..1 a bridge that rattles (sitar, shamisen)
  - seconds: length of the buffer
*/
export function pluck(sr, freq, { decay = 3, bright = 0.6, pick = 0.2, stretch = 0.5, buzz = 0, seconds = 2, seed = 7 } = {}) {
	const L = Math.max(2, Math.floor(sr / freq));
	const rate = (L * freq) / sr;
	const n = Math.floor(seconds * sr);
	const y = new Float32Array(n);
	const noise = rng(seed + L);
	// excitation: noise, lowpassed by how bright the pluck is, combed by where
	const exc = new Float32Array(L);
	const k = 0.05 + 0.9 * bright;
	let lp = 0;
	for (let i = 0; i < L; i++) exc[i] = lp += k * (noise() - lp);
	const p = Math.max(1, Math.round(pick * L));
	for (let i = 0; i < Math.min(L, n); i++) y[i] = exc[i] - exc[(i + L - p) % L] * 0.9;
	// loop gain so the fundamental falls 60 dB in `decay` seconds (scaled by pitch)
	const t60 = decay * Math.pow(220 / freq, 0.5);
	const g = Math.pow(10, -3 / (t60 * (sr / L)));
	const s = 0.5 + 0.5 * stretch * 0.98; // weight of the newer sample: closer to 1, brighter loop
	let peak = 1e-9;
	for (let i = 0; i < L; i++) peak = Math.max(peak, Math.abs(y[i]));
	for (let i = L; i < n; i++) {
		const a = y[i - L];
		const b = y[i - L - 1 >= 0 ? i - L - 1 : i - L];
		// a curved bridge (sitar, shamisen): while the string swings wide it keeps its treble
		const w = buzz ? Math.min(0.995, s + buzz * 0.5 * Math.min(1, Math.abs(a) / (peak * 0.3))) : s;
		y[i] = g * (w * a + (1 - w) * b);
	}
	if (buzz) {
		// and it rattles against it: a touch of odd-harmonic grit
		for (let i = 0; i < n; i++) {
			const x = y[i] / peak;
			y[i] = (x - buzz * 0.3 * x * x * x) * peak;
		}
	}
	normalize(y, 0.8);
	edges(y, sr, 0.3, 30);
	return { data: y, rate };
}

/* ---------- drum kit ---------- */

// sum of six square waves at clashing frequencies: the 808 trick for metal
const METAL = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];
function metal(n, sr, scale = 1, tones = METAL) {
	const x = new Float32Array(n);
	for (const f of tones) {
		const inc = (f * scale) / sr;
		let ph = (f * 0.0137) % 1;
		for (let i = 0; i < n; i++) {
			ph += inc;
			x[i] += ph % 1 < 0.5 ? 1 : -1;
		}
	}
	return x;
}
function noiseArr(n, seed) {
	const r = rng(seed);
	const x = new Float32Array(n);
	for (let i = 0; i < n; i++) x[i] = r();
	return x;
}
// a sine whose pitch falls from f1 to f0 with time constant `drop`
function sweep(n, sr, f0, f1, drop, tau, phase = 0) {
	const x = new Float32Array(n);
	let ph = phase;
	for (let i = 0; i < n; i++) {
		const t = i / sr;
		const f = f0 + (f1 - f0) * exp(t, drop);
		ph += (2 * Math.PI * f) / sr;
		x[i] = Math.sin(ph) * exp(t, tau);
	}
	return x;
}
function env(x, sr, tau, attack = 0) {
	for (let i = 0; i < x.length; i++) {
		const t = i / sr;
		x[i] *= (attack ? Math.min(1, t / attack) : 1) * exp(t, tau);
	}
	return x;
}
function mix(n, ...parts) {
	const out = new Float32Array(n);
	for (const [x, g] of parts) for (let i = 0; i < n; i++) out[i] += x[i] * g;
	return out;
}
// modal: a few sine partials, each with its own ring
function modes(n, sr, list) {
	const out = new Float32Array(n);
	for (const [f, g, tau] of list) {
		const w = (2 * Math.PI * f) / sr;
		for (let i = 0; i < n; i++) out[i] += Math.sin(w * i) * g * Math.exp(-i / sr / tau);
	}
	return out;
}

const kick = (sr, { f0, f1, drop, tau, click }) => (n) =>
	mix(n, [sweep(n, sr, f0, f1, drop, tau), 1], [env(biquad(noiseArr(n, 3), sr, "bandpass", 3000, 1), sr, 0.004), click]);

const snare = (sr, { tone, tau, ntau, nf, ng }) => (n) =>
	mix(n,
		[sweep(n, sr, tone, tone * 1.6, 0.01, tau), 0.7],
		[sweep(n, sr, tone * 1.84, tone * 2.5, 0.01, tau * 0.7), 0.35],
		[env(biquad(biquad(noiseArr(n, 5), sr, "highpass", nf * 0.5, 0.7), sr, "peaking", nf, 0.8, 6), sr, ntau), ng]);

const tom = (sr, f) => (n) =>
	mix(n, [sweep(n, sr, f, f * 1.5, 0.05, 0.22 + 30 / f), 1], [sweep(n, sr, f * 1.5, f * 2.2, 0.03, 0.08), 0.2],
		[env(biquad(noiseArr(n, 9), sr, "bandpass", f * 6, 1.2), sr, 0.02), 0.25]);

const hat = (sr, tau, scale = 1) => (n) =>
	env(biquad(biquad(mix(n, [metal(n, sr, scale * 1.7), 0.5], [noiseArr(n, 11), 0.35]), sr, "highpass", 7000, 0.9), sr, "peaking", 10000, 1, 4), sr, tau);

const cymbal = (sr, { tau, scale = 1, hp = 4500, noise = 0.6, bell = 0, seed = 13, attack = 0 }) => (n) => {
	const body = biquad(mix(n, [metal(n, sr, scale * 2.1), 0.4], [metal(n, sr, scale * 3.3), 0.25], [noiseArr(n, seed), noise]), sr, "highpass", hp, 0.7);
	env(body, sr, tau, attack);
	if (!bell) return body;
	return mix(n, [body, 1], [modes(n, sr, [[2370 * scale, 1, 0.9], [3170 * scale, 0.6, 0.7], [5010 * scale, 0.4, 0.5]]), bell]);
};

const drum = (sr, f, tau, slap = 0.3, seed = 17) => (n) =>
	mix(n, [sweep(n, sr, f, f * 1.15, 0.01, tau), 1], [sweep(n, sr, f * 2.75, f * 2.9, 0.01, tau * 0.5), 0.25],
		[env(biquad(noiseArr(n, seed), sr, "bandpass", 2500, 0.8), sr, 0.008), slap]);

const block = (sr, f, tau) => (n) =>
	mix(n, [modes(n, sr, [[f, 1, tau], [f * 2.4, 0.4, tau * 0.6], [f * 4.1, 0.15, tau * 0.4]]), 1],
		[env(biquad(noiseArr(n, 19), sr, "bandpass", f * 2, 2), sr, 0.003), 0.3]);

const shaker = (sr, hp, tau, grains = 0, attack = 0.01) => (n) => {
	const x = biquad(noiseArr(n, 23), sr, "highpass", hp, 0.8);
	for (let i = 0; i < n; i++) {
		const t = i / sr;
		const g = grains ? 0.6 + 0.4 * Math.sin(2 * Math.PI * grains * t) : 1;
		x[i] *= g * Math.min(1, t / attack) * exp(t, tau);
	}
	return x;
};

/* a train of little hits, like a scraped gourd or a rattling slap */
const train = (sr, { rate, tau, f, q, count = 99, rateDrift = 0 }) => (n) => {
	const out = new Float32Array(n);
	const r = rng(29);
	let t = 0;
	for (let k = 0; k < count; k++) {
		const i0 = Math.floor(t * sr);
		if (i0 >= n) break;
		const a = exp(t, tau);
		for (let i = 0; i < 0.006 * sr && i0 + i < n; i++) out[i0 + i] += r() * a * exp(i / sr, 0.0015);
		t += 1 / (rate * (1 + rateDrift * t));
	}
	return biquad(out, sr, "bandpass", f, q);
};

const whistle = (sr, seconds) => (n) => {
	const x = new Float32Array(n);
	let ph = 0;
	for (let i = 0; i < n; i++) {
		const t = i / sr;
		const f = 2600 + 140 * Math.sign(Math.sin(2 * Math.PI * 24 * t)); // the pea in the whistle
		ph += (2 * Math.PI * f) / sr;
		x[i] = Math.sin(ph) * Math.min(1, t / 0.01) * (t < seconds ? 1 : exp(t - seconds, 0.02));
	}
	return x;
};

const cuica = (sr, from, to, seconds) => (n) => {
	const x = new Float32Array(n);
	let ph = 0;
	for (let i = 0; i < n; i++) {
		const t = i / sr;
		const u = Math.min(1, t / seconds);
		const f = from + (to - from) * Math.sin((u * Math.PI) / 2);
		ph += (2 * Math.PI * f) / sr;
		x[i] = (Math.sin(ph) + 0.3 * Math.sin(2 * ph)) * Math.min(1, t / 0.015) * (t < seconds ? 1 : exp(t - seconds, 0.03));
	}
	return x;
};

const triangle = (sr, tau) => (n) => modes(n, sr, [[4120, 1, tau], [5340, 0.6, tau * 0.9], [6280, 0.4, tau * 0.8], [7570, 0.3, tau * 0.7], [9210, 0.2, tau * 0.6]]);

const clap = (sr) => (n) => {
	const out = new Float32Array(n);
	const src = noiseArr(n, 31);
	for (let i = 0; i < n; i++) {
		const t = i / sr;
		let e = 0;
		for (const t0 of [0, 0.011, 0.022, 0.031]) if (t >= t0) e = Math.max(e, exp(t - t0, t0 === 0.031 ? 0.09 : 0.006));
		out[i] = src[i] * e;
	}
	return biquad(biquad(out, sr, "bandpass", 1150, 1.1), sr, "highpass", 500, 0.7);
};

const tambourine = (sr) => (n) => {
	const jingles = biquad(mix(n, [metal(n, sr, 9.5, [205.3, 304.4, 369.6]), 0.4], [noiseArr(n, 37), 0.6]), sr, "highpass", 6500, 0.9);
	for (let i = 0; i < n; i++) {
		const t = i / sr;
		jingles[i] *= exp(t, 0.12) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 23 * t));
	}
	return mix(n, [jingles, 1], [env(biquad(noiseArr(n, 41), sr, "bandpass", 700, 1.5), sr, 0.02), 0.4]);
};

const cowbell = (sr) => (n) =>
	env(biquad(mix(n, [metal(n, sr, 1, [540]), 0.6], [metal(n, sr, 1, [800]), 0.4]), sr, "bandpass", 1000, 1.4), sr, 0.12);

const timbale = (sr, f) => (n) =>
	mix(n, [modes(n, sr, [[f, 1, 0.25], [f * 1.58, 0.5, 0.18], [f * 2.14, 0.4, 0.15], [f * 3.3, 0.2, 0.5]]), 1],
		[env(biquad(noiseArr(n, 43), sr, "bandpass", 3000, 0.9), sr, 0.02), 0.5]);

const agogo = (sr, f) => (n) => modes(n, sr, [[f, 1, 0.3], [f * 2.24, 0.4, 0.2], [f * 3.74, 0.25, 0.12], [f * 5.4, 0.1, 0.08]]);

/* key: [seconds, render(n) -> Float32Array, level] */
const KIT = (sr) => ({
	35: [0.7, kick(sr, { f0: 48, f1: 120, drop: 0.035, tau: 0.22, click: 0.3 }), 1],
	36: [0.6, kick(sr, { f0: 55, f1: 180, drop: 0.025, tau: 0.16, click: 0.6 }), 1],
	37: [0.12, block(sr, 1700, 0.02), 0.6],
	38: [0.45, snare(sr, { tone: 185, tau: 0.08, ntau: 0.14, nf: 3500, ng: 0.9 }), 0.9],
	39: [0.4, clap(sr), 0.9],
	40: [0.35, snare(sr, { tone: 230, tau: 0.05, ntau: 0.09, nf: 6000, ng: 1.1 }), 0.9],
	41: [1, tom(sr, 75), 0.9],
	42: [0.15, hat(sr, 0.035), 0.5],
	43: [1, tom(sr, 88), 0.9],
	44: [0.2, hat(sr, 0.05, 0.9), 0.4],
	45: [0.9, tom(sr, 102), 0.9],
	46: [0.9, hat(sr, 0.35), 0.5],
	47: [0.8, tom(sr, 118), 0.9],
	48: [0.8, tom(sr, 138), 0.9],
	49: [2.5, cymbal(sr, { tau: 0.75, scale: 1, hp: 4000, noise: 0.7 }), 0.55],
	50: [0.7, tom(sr, 162), 0.9],
	51: [2, cymbal(sr, { tau: 0.6, scale: 1.3, hp: 6000, noise: 0.25, bell: 0.08 }), 0.45],
	52: [1.8, (n) => biquad(cymbal(sr, { tau: 0.45, scale: 0.8, hp: 2500, noise: 0.9, seed: 47 })(n), sr, "peaking", 3200, 2, 9), 0.4],
	53: [1.6, cymbal(sr, { tau: 0.25, scale: 1.4, hp: 7000, noise: 0.1, bell: 0.6 }), 0.5],
	54: [0.45, tambourine(sr), 0.6],
	55: [1.2, cymbal(sr, { tau: 0.3, scale: 1.5, hp: 6000, noise: 0.8, seed: 53 }), 0.5],
	56: [0.45, cowbell(sr), 0.6],
	57: [3, cymbal(sr, { tau: 0.95, scale: 0.85, hp: 3500, noise: 0.8, seed: 59 }), 0.55],
	58: [0.9, train(sr, { rate: 28, tau: 0.25, f: 2600, q: 2.5, rateDrift: 0.5 }), 1],
	59: [2.2, cymbal(sr, { tau: 0.7, scale: 1.1, hp: 5000, noise: 0.35, bell: 0.04, seed: 61 }), 0.45],
	60: [0.3, drum(sr, 420, 0.07, 0.35), 0.8],
	61: [0.35, drum(sr, 300, 0.09, 0.35), 0.8],
	62: [0.15, drum(sr, 340, 0.03, 0.6), 0.8],
	63: [0.45, drum(sr, 330, 0.16, 0.3), 0.8],
	64: [0.5, drum(sr, 220, 0.19, 0.3), 0.8],
	65: [0.6, timbale(sr, 520), 0.7],
	66: [0.6, timbale(sr, 400), 0.7],
	67: [0.6, agogo(sr, 920), 0.6],
	68: [0.6, agogo(sr, 640), 0.6],
	69: [0.2, shaker(sr, 4500, 0.05, 0, 0.012), 0.5],
	70: [0.12, shaker(sr, 6500, 0.025, 0, 0.004), 0.5],
	71: [0.22, whistle(sr, 0.12), 0.4],
	72: [0.65, whistle(sr, 0.55), 0.4],
	73: [0.22, train(sr, { rate: 110, tau: 0.2, f: 2800, q: 3, count: 14 }), 1],
	74: [0.55, train(sr, { rate: 70, tau: 0.6, f: 2600, q: 3, count: 34 }), 1],
	75: [0.15, block(sr, 2500, 0.035), 0.7],
	76: [0.18, block(sr, 1180, 0.03), 0.7],
	77: [0.2, block(sr, 820, 0.035), 0.7],
	78: [0.25, cuica(sr, 620, 560, 0.1), 0.5],
	79: [0.55, cuica(sr, 380, 860, 0.35), 0.5],
	80: [0.2, triangle(sr, 0.05), 0.4],
	81: [2.2, triangle(sr, 0.9), 0.4],
});

/* textures that loop under a held note */
export const LOOPS = {
	// a crowd: hundreds of claps at random, each a short bandpassed burst
	applause: (sr) => {
		const n = sr * 3;
		const out = new Float32Array(n);
		const r = rng(71);
		const burst = Math.floor(0.012 * sr);
		for (let k = 0; k < 900; k++) {
			const at = Math.floor(((r() + 1) / 2) * n);
			const a = 0.4 + 0.6 * Math.abs(r());
			for (let i = 0; i < burst; i++) out[(at + i) % n] += r() * a * Math.exp(-i / (0.003 * sr));
		}
		biquad(out, sr, "bandpass", 1400, 0.6);
		return normalize(out, 0.8);
	},
};

const kits = new Map();
/** render one GM drum key at sample rate sr: { data, level } or null */
export function drumSample(sr, key) {
	if (!kits.has(sr)) kits.set(sr, KIT(sr));
	const entry = kits.get(sr)[key];
	if (!entry) return null;
	const [seconds, render, level] = entry;
	const n = Math.floor(seconds * sr);
	const data = edges(normalize(render(n), 0.9), sr, 0.2, 15);
	return { data, level };
}
export const DRUM_KEYS = Array.from({ length: 47 }, (_, i) => 35 + i);
