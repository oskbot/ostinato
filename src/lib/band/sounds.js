/*
  The band's own sounds, made with Web Audio: drums by General MIDI
  percussion key (the same numbers the patterns use, so a GM drum kit
  can take over key by key), a bass and a soft electric piano.
  Each function schedules one note at audio time t on `out`.
*/

const noiseBuffers = new WeakMap();
const noise = (ctx) => {
	if (!noiseBuffers.has(ctx)) {
		const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
		const d = buf.getChannelData(0);
		for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
		noiseBuffers.set(ctx, buf);
	}
	return noiseBuffers.get(ctx);
};

const env = (ctx, out, t, peak, decay) => {
	const g = ctx.createGain();
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + 0.004);
	g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
	g.connect(out);
	return g;
};

const hiss = (ctx, out, t, { type = "highpass", freq = 7000, q = 1, peak = 0.15, decay = 0.05 }) => {
	const n = ctx.createBufferSource();
	n.buffer = noise(ctx);
	const f = ctx.createBiquadFilter();
	f.type = type;
	f.frequency.value = freq;
	f.Q.value = q;
	n.connect(f).connect(env(ctx, out, t, peak, decay));
	n.start(t, Math.random() * 0.5);
	n.stop(t + decay + 0.02);
};

const thump = (ctx, out, t, { from = 130, to = 45, drop = 0.15, peak = 0.9, decay = 0.35, type = "sine" }) => {
	const o = ctx.createOscillator();
	o.type = type;
	o.frequency.setValueAtTime(from, t);
	o.frequency.exponentialRampToValueAtTime(to, t + drop);
	o.connect(env(ctx, out, t, peak, decay));
	o.start(t);
	o.stop(t + decay + 0.05);
};

const tone = (ctx, out, t, { freq, peak = 0.3, decay = 0.1, type = "square" }) => {
	const o = ctx.createOscillator();
	o.type = type;
	o.frequency.value = freq;
	o.connect(env(ctx, out, t, peak, decay));
	o.start(t);
	o.stop(t + decay + 0.05);
};

const TOMS = { 41: 70, 43: 85, 45: 100, 47: 120, 48: 140, 50: 165 };

/* one drum hit; level 0–1 */
export const drum = (ctx, out, key, t, level = 0.7) => {
	const v = level;
	key = Number(key);
	switch (key) {
		case 35:
		case 36:
			return thump(ctx, out, t, { peak: 0.9 * v });
		case 37:
			hiss(ctx, out, t, { type: "bandpass", freq: 2500, q: 3, peak: 0.5 * v, decay: 0.04 });
			return tone(ctx, out, t, { freq: 1700, type: "triangle", peak: 0.2 * v, decay: 0.03 });
		case 38:
		case 40:
			thump(ctx, out, t, { from: 220, to: 160, drop: 0.05, peak: 0.25 * v, decay: 0.1 });
			return hiss(ctx, out, t, { type: "bandpass", freq: 1800, peak: 0.55 * v, decay: 0.18 });
		case 39:
			[0, 0.01, 0.022].forEach((d) => hiss(ctx, out, t + d, { type: "bandpass", freq: 1200, q: 1.5, peak: 0.5 * v, decay: 0.08 }));
			return;
		case 42:
			return hiss(ctx, out, t, { peak: 0.2 * v, decay: 0.045 });
		case 44:
			return hiss(ctx, out, t, { peak: 0.12 * v, decay: 0.035, freq: 6000 });
		case 46:
			return hiss(ctx, out, t, { peak: 0.16 * v, decay: 0.3 });
		case 49:
		case 52:
		case 55:
		case 57:
			return hiss(ctx, out, t, { freq: 4500, peak: 0.25 * v, decay: 1.2 });
		case 51:
		case 59:
			hiss(ctx, out, t, { freq: 6500, peak: 0.14 * v, decay: 0.3 });
			return tone(ctx, out, t, { freq: 5200, type: "sine", peak: 0.02 * v, decay: 0.3 });
		case 53:
			return tone(ctx, out, t, { freq: 2600, type: "sine", peak: 0.12 * v, decay: 0.5 });
		case 54:
		case 69:
		case 70:
			return hiss(ctx, out, t, { freq: 8000, peak: 0.18 * v, decay: 0.07 });
		case 56:
			tone(ctx, out, t, { freq: 560, peak: 0.08 * v, decay: 0.15 });
			return tone(ctx, out, t, { freq: 845, peak: 0.08 * v, decay: 0.15 });
		case 75:
		case 76:
		case 77:
			return tone(ctx, out, t, { freq: key === 77 ? 1600 : 2400, type: "sine", peak: 0.3 * v, decay: 0.05 });
		default:
			if (TOMS[key]) return thump(ctx, out, t, { from: TOMS[key] * 1.6, to: TOMS[key], drop: 0.08, peak: 0.6 * v, decay: 0.3 });
			return tone(ctx, out, t, { freq: 200 + key * 20, type: "triangle", peak: 0.2 * v, decay: 0.08 });
	}
};

const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

export const bass = (ctx, out, midi, t, dur, level = 0.7) => {
	const o = ctx.createOscillator();
	o.type = "triangle";
	o.frequency.value = hz(midi);
	const f = ctx.createBiquadFilter();
	f.type = "lowpass";
	f.frequency.value = 600;
	const g = ctx.createGain();
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(level, t + 0.01);
	g.gain.setTargetAtTime(0.0001, t + dur, 0.05);
	o.connect(f).connect(g).connect(out);
	o.start(t);
	o.stop(t + dur + 0.3);
};

/* a soft electric piano: a sine with a little bell on top, fading */
export const keys = (ctx, out, midi, t, dur, level = 0.35) => {
	const g = ctx.createGain();
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(level * 0.5, t + 0.008);
	g.gain.setTargetAtTime(level * 0.18, t + 0.01, 0.4);
	g.gain.setTargetAtTime(0.0001, t + dur, 0.08);
	g.connect(out);
	const o = ctx.createOscillator();
	o.frequency.value = hz(midi);
	o.connect(g);
	const bell = ctx.createOscillator();
	bell.frequency.value = hz(midi) * 4;
	const bg = ctx.createGain();
	bg.gain.setValueAtTime(level * 0.08, t);
	bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
	bell.connect(bg).connect(g);
	[o, bell].forEach((x) => (x.start(t), x.stop(t + dur + 0.5)));
};
