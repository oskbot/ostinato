// Browser-side benchmark for the General MIDI sounds. Runs in a page that has
// <piano-audio> defined (any page of the site), e.g. with the headless helper:
//   node check.mjs http://localhost:PORT/tools/sounds "$(cat bench/gm-bench.js)"
// BENCH = "render" (default): every program renders a 10-note chord offline:
//   render time, peak, clicks at release and at all-notes-off, distinctness.
// BENCH = "live": a real AudioContext plays a two-hand texture for SECONDS,
//   and reports underruns from AudioContext.playbackStats.
const MODE = globalThis.BENCH || "render";
const A = customElements.get("piano-audio");
const sr = 44100;
const CHORD = [48, 52, 55, 59, 62, 64, 67, 71, 74, 77]; // two hands, five fingers each
const ids = [...Array(128).keys()].map((p) => "gm-" + p).concat(["gm-drums", "piano-synth", "fm-epiano", "pad", "bell", "chip-lead", "sine"]);

function mono(buf) {
	const l = buf.getChannelData(0), r = buf.getChannelData(1);
	const x = new Float32Array(l.length);
	for (let i = 0; i < x.length; i++) x[i] = (l[i] + r[i]) / 2;
	return x;
}
const maxJump = (x, a, b) => {
	let m = 0;
	for (let i = Math.max(1, Math.floor(a * sr)); i < Math.min(x.length, Math.floor(b * sr)); i++) m = Math.max(m, Math.abs(x[i] - x[i - 1]));
	return m;
};
const peakOf = (buf) => {
	let p = 0;
	for (let c = 0; c < 2; c++) for (const v of buf.getChannelData(c)) p = Math.max(p, Math.abs(v));
	return p;
};

async function render(id, secs, events, notes = CHORD) {
	const ctx = new OfflineAudioContext(2, Math.floor(sr * secs), sr);
	const el = new A();
	el.setupAudio(ctx);
	el._sound = id; // straight in, without events or storage
	el.controlChange(0, 91, 0); // dry, so clicks can't hide in the reverb
	el.reverbWetGain.gain.value = 0;
	for (const [t, fn] of events) ctx.suspend(t).then(() => { fn(el, notes); ctx.resume(); });
	const t0 = performance.now();
	const buf = await ctx.startRendering();
	return { buf, ms: performance.now() - t0 };
}
const on = (el, notes) => notes.forEach((m, i) => el.noteOn(0, m, 70 + (i % 4) * 15));
const off = (el, notes) => notes.forEach((m) => el.noteOff(0, m));

// a coarse picture of a sound, to tell sounds apart: 48 log bands at three moments, and its loudness over time
function fingerprint(x) {
	const N = 2048, bands = 48, out = [];
	for (const t of [0.03, 0.25, 0.8]) {
		const s = Math.floor(t * sr);
		const re = new Float32Array(N), im = new Float32Array(N);
		for (let i = 0; i < N; i++) re[i] = (x[s + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
		// FFT, radix 2
		for (let i = 1, j = 0; i < N; i++) {
			let bit = N >> 1;
			for (; j & bit; bit >>= 1) j ^= bit;
			j ^= bit;
			if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
		}
		for (let len = 2; len <= N; len <<= 1) {
			const w = (-2 * Math.PI) / len;
			for (let i = 0; i < N; i += len)
				for (let k = 0; k < len / 2; k++) {
					const c = Math.cos(w * k), sn = Math.sin(w * k);
					const a = i + k, b = i + k + len / 2;
					const tr = re[b] * c - im[b] * sn, ti = re[b] * sn + im[b] * c;
					re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
				}
		}
		const band = new Float32Array(bands);
		for (let k = 1; k < N / 2; k++) {
			const hz = (k * sr) / N;
			const bi = Math.min(bands - 1, Math.max(0, Math.floor((Math.log2(hz / 40) / Math.log2(16000 / 40)) * bands)));
			band[bi] += re[k] * re[k] + im[k] * im[k];
		}
		let total = 1e-12;
		for (const v of band) total += v;
		for (const v of band) out.push(Math.log10(v / total + 1e-6));
	}
	for (let t = 0; t < 1.4; t += 0.1) {
		let e = 0;
		const a = Math.floor(t * sr), b = Math.floor((t + 0.1) * sr);
		for (let i = a; i < b; i++) e += x[i] * x[i];
		out.push(Math.log10(e / (b - a) + 1e-9) * 3);
	}
	return out;
}
const dist = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / a.length);

if (MODE === "live") {
	const SECONDS = globalThis.SECONDS || 20;
	const el = document.querySelector("piano-audio");
	const ctx = el.audioContext;
	await ctx.resume();
	const progs = globalThis.PROGRAMS || [0, 4, 24, 48, 61, 89];
	const before = ctx.playbackStats ? { ...JSON.parse(JSON.stringify(ctx.playbackStats.toJSON?.() ?? {})) } : null;
	const t0 = performance.now();
	let i = 0;
	// every 0.5 s: release the chord, change program, play the next one; a steady 10 held notes plus releases
	while (performance.now() - t0 < SECONDS * 1000) {
		el._sound = "gm-" + progs[i % progs.length];
		const notes = CHORD.map((m) => m + ((i * 5) % 7));
		notes.forEach((m, k) => el.noteOn(0, m, 60 + (k % 5) * 12));
		await new Promise((r) => setTimeout(r, 500));
		notes.forEach((m) => el.noteOff(0, m));
		i++;
	}
	await new Promise((r) => setTimeout(r, 1500));
	const stats = ctx.playbackStats?.toJSON?.() ?? ctx.playbackStats;
	return { chords: i, seconds: SECONDS, voicesLeft: el.sounding.length, before, after: JSON.parse(JSON.stringify(stats)) };
}

if (MODE === "loud") {
	// loudness of middle C, velocity 100, for each program: the loudest 50 ms, in dB
	const out = [];
	for (let p = 0; p < 128; p++) {
		const one = await render("gm-" + p, 1.5, [[0.02, (el) => el.noteOn(0, 60, 100)], [1.0, (el) => el.noteOff(0, 60)]]);
		const z = mono(one.buf);
		let loud = 0;
		for (let a = 0; a + 2205 < z.length; a += 1102) {
			let e = 0;
			for (let i = a; i < a + 2205; i++) e += z[i] * z[i];
			loud = Math.max(loud, e / 2205);
		}
		out.push(+(10 * Math.log10(loud + 1e-12)).toFixed(1));
	}
	return out;
}

const results = [];
for (const id of ids) {
	// 10 notes held 1.5 s, let go, 1.5 s more to ring out
	const main = await render(id, 3, [[0.02, on], [1.52, off]]);
	const x = mono(main.buf);
	// all notes off in the middle of a held chord: the cut must be a fade
	const cut = await render(id, 1.2, [[0.02, on], [0.8, (el) => el.controlChange(0, 123, 0)]]);
	const y = mono(cut.buf);
	const tailFrom = 2.9; // anything still there after 1.4 s of release?
	let tail = 0;
	for (let i = Math.floor(tailFrom * sr); i < x.length; i++) tail = Math.max(tail, Math.abs(x[i]));
	let after = 0;
	for (let i = Math.floor(0.85 * sr); i < y.length; i++) after = Math.max(after, Math.abs(y[i]));
	results.push({
		id,
		renderMs: Math.round(main.ms),
		realtimeX: +(3 / (main.ms / 1000)).toFixed(1),
		peak: +peakOf(main.buf).toFixed(3),
		// largest sample step right after the event, over the largest one just before: >> 1 is a click
		// (floored at -60 dB of the peak, so a sound that has already died away does not count)
		releaseJump: +(maxJump(x, 1.52, 1.56) / Math.max(maxJump(x, 1.42, 1.52), peakOf(main.buf) * 1e-3)).toFixed(2),
		cutJump: +(maxJump(y, 0.8, 0.84) / Math.max(maxJump(y, 0.7, 0.8), peakOf(cut.buf) * 1e-3)).toFixed(2),
		silentAfterCut: after < 1e-3,
	});
	if (id.startsWith("gm-") && id !== "gm-drums") {
		const one = await render(id, 1.5, [[0.02, (el) => el.noteOn(0, 60, 100)], [1.0, (el) => el.noteOff(0, 60)]]);
		const z = mono(one.buf);
		results.at(-1).print = fingerprint(z);
		// loudness: the loudest 50 ms, in dB
		let loud = 0;
		for (let a = 0; a + 2205 < z.length; a += 1102) {
			let e = 0;
			for (let i = a; i < a + 2205; i++) e += z[i] * z[i];
			loud = Math.max(loud, e / 2205);
		}
		results.at(-1).loudDb = +(10 * Math.log10(loud + 1e-12)).toFixed(1);
	}
}
// how far apart are the closest sounds?
const gm = results.filter((r) => r.print);
const pairs = [];
for (let i = 0; i < gm.length; i++) for (let j = i + 1; j < gm.length; j++) pairs.push([dist(gm[i].print, gm[j].print), gm[i].id, gm[j].id]);
pairs.sort((a, b) => a[0] - b[0]);
const all = results.map(({ print, ...r }) => r);
const sum = (k) => all.map((r) => r[k]);
return {
	totalRenderMs: Math.round(all.reduce((s, r) => s + r.renderMs, 0)),
	slowest: [...all].sort((a, b) => a.realtimeX - b.realtimeX).slice(0, 6).map((r) => `${r.id} ${r.realtimeX}x`),
	medianRealtimeX: sum("realtimeX").sort((a, b) => a - b)[Math.floor(all.length / 2)],
	maxPeak: Math.max(...sum("peak")),
	worstRelease: [...all].sort((a, b) => b.releaseJump - a.releaseJump).slice(0, 6).map((r) => `${r.id} ${r.releaseJump}`),
	worstCut: [...all].sort((a, b) => b.cutJump - a.cutJump).slice(0, 6).map((r) => `${r.id} ${r.cutJump}`),
	notSilentAfterCut: all.filter((r) => !r.silentAfterCut).map((r) => r.id),
	closestPairs: pairs.slice(0, 8).map(([d, a, b]) => `${a}~${b} ${d.toFixed(3)}`),
	medianPairDistance: pairs[Math.floor(pairs.length / 2)][0].toFixed(3),
	loudness: globalThis.ROWS ? all.filter((r) => r.loudDb !== undefined).map((r) => r.loudDb) : undefined,
	rows: globalThis.ROWS ? all : undefined,
};
