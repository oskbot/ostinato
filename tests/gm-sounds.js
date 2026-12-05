import test from "ava";
import { GM_PROGRAMS, GM_DRUMS, GM_FAMILIES } from "../src/lib/piano/synths/gm-names.js";
import { GM_PATCHES } from "../src/lib/piano/synths/gm-patches.js";
import { makeVoice } from "../src/lib/piano/synths/gm-voice.js";
import { drumSample, pluck } from "../src/lib/piano/synths/gm-dsp.js";
import { getMidiProgram, MIDI_INSTRUMENTS_MAP, MIDI_PERCUSSIONS_MAP } from "../src/lib/piano/midi-gm.js";

/* a pretend AudioContext: records nodes, connections and starts, makes no sound */
function mockContext() {
	const nodes = [];
	const param = (value = 0) => ({
		value,
		events: [],
		setValueAtTime(v, t) { this.events.push(["set", v, t]); },
		linearRampToValueAtTime(v, t) { this.events.push(["lin", v, t]); },
		exponentialRampToValueAtTime(v, t) { this.events.push(["exp", v, t]); },
		setTargetAtTime(v, t, c) { this.events.push(["target", v, t, c]); },
		cancelScheduledValues() {},
		cancelAndHoldAtTime() {},
	});
	const node = (type, params = {}) => {
		const n = {
			type,
			outs: [],
			connect(to) { this.outs.push(to); return to; },
			disconnect() { this.outs = []; },
			...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, param(v)])),
		};
		nodes.push(n);
		return n;
	};
	const source = (type, params) => {
		const n = node(type, params);
		n.start = function (t) { this.started = t; };
		n.stop = function (t) { this.stopped = t; };
		return n;
	};
	return {
		nodes,
		sampleRate: 44100,
		currentTime: 0,
		createGain: () => node("gain", { gain: 1 }),
		createStereoPanner: () => node("pan", { pan: 0 }),
		createBiquadFilter: () => node("biquad", { frequency: 350, Q: 1, gain: 0 }),
		createWaveShaper: () => node("shaper"),
		createOscillator: () => Object.assign(source("osc", { frequency: 440, detune: 0 }), { setPeriodicWave() {} }),
		createBufferSource: () => source("buffer", { playbackRate: 1, detune: 0 }),
		createConstantSource: () => source("const", { offset: 0 }),
		createPeriodicWave: () => ({}),
		createBuffer: (ch, len, sr) => {
			const data = new Float32Array(len);
			return { duration: len / sr, getChannelData: () => data };
		},
	};
}

// does sound reach `out` from a started source?
const reaches = (from, out, seen = new Set()) => {
	if (from === out) return true;
	if (seen.has(from) || !from?.outs) return false;
	seen.add(from);
	return from.outs.some((n) => reaches(n, out, seen));
};

test("General MIDI lists all 128 programs in 16 families of 8", (t) => {
	t.is(GM_PROGRAMS.length, 128);
	t.is(GM_FAMILIES.length, 16);
	t.is(new Set(GM_PROGRAMS.map((p) => p.id)).size, 128);
	t.is(GM_PROGRAMS[0].name, "Acoustic Grand Piano");
	t.is(GM_PROGRAMS[40].name, "Violin");
	t.is(GM_PROGRAMS[127].name, "Gunshot");
	for (const f of GM_FAMILIES) t.is(GM_PROGRAMS.filter((p) => p.family === f.id).length, 8, f.id);
});

test("the drum map covers keys 35 to 81", (t) => {
	t.deepEqual(GM_DRUMS.map((d) => d.key), Array.from({ length: 47 }, (_, i) => 35 + i));
	t.is(GM_DRUMS.find((d) => d.key === 38).name, "Acoustic Snare");
	t.is(GM_DRUMS.find((d) => d.key === 81).name, "Open Triangle");
});

test("every program has its own patch", (t) => {
	t.is(GM_PATCHES.length, 128);
	const seen = new Map();
	GM_PATCHES.forEach((p, i) => {
		const key = JSON.stringify(p);
		t.false(seen.has(key), `${GM_PROGRAMS[i].name} sounds like ${GM_PROGRAMS[seen.get(key)]?.name}`);
		seen.set(key, i);
	});
});

for (const p of GM_PROGRAMS) {
	test(`program ${p.program} ${p.name} builds a voice that sounds and stops`, (t) => {
		const ctx = mockContext();
		const out = { outs: [] };
		const chan = { bendCents: 0, targets: new Set() };
		for (const midi of [36, 60, 84]) {
			const voice = makeVoice(ctx, out, { ...GM_PATCHES[p.program], id: "gm-" + p.program }, { midi, velocity: 90 }, chan);
			t.is(typeof voice.stop, "function");
			t.is(typeof voice.kill, "function");
			const sources = ctx.nodes.filter((n) => n.start && n.started !== undefined && n.type !== "const");
			t.true(sources.length > 0, "starts something");
			t.true(sources.some((s) => reaches(s, out)), "reaches the output");
			if (!p.family.endsWith("effects") && p.program !== 119) t.true(chan.targets.size > 0, "pitch bend can reach it");
			voice.stop(0.5);
			t.true(Number.isFinite(voice.end), "ends after release");
			t.true(sources.every((s) => s.stopped !== undefined), "every source stops");
			ctx.nodes.length = 0;
		}
	});
}

test("every GM drum renders a sound of its own", (t) => {
	const sr = 22050;
	const prints = new Map();
	for (const d of GM_DRUMS) {
		const s = drumSample(sr, d.key);
		t.truthy(s, d.name);
		let peak = 0, energy = 0, cross = 0;
		for (let i = 0; i < s.data.length; i++) {
			const x = s.data[i];
			t.false(Number.isNaN(x));
			peak = Math.max(peak, Math.abs(x));
			energy += x * x;
			if (i && Math.sign(x) !== Math.sign(s.data[i - 1])) cross++;
		}
		t.true(peak > 0.5 && peak <= 1, `${d.name} peak ${peak}`);
		t.is(Math.abs(s.data[s.data.length - 1]), 0, `${d.name} ends in silence`);
		// length, loudness and brightness together
		const print = [s.data.length, Math.round((energy / s.data.length) * 1000), Math.round(cross / 50)].join(":");
		t.false(prints.has(print), `${d.name} is the same as ${prints.get(print)}`);
		prints.set(print, d.name);
	}
	t.is(drumSample(sr, 34), null);
});

test("a plucked string is in tune", (t) => {
	const sr = 44100;
	for (const f of [82.41, 440, 1318.5]) {
		const { data, rate } = pluck(sr, f, { seconds: 0.5 });
		t.is(Math.floor(sr / f), Math.round((rate * sr) / f));
		t.true(data.some((x) => Math.abs(x) > 0.1));
	}
});

test("midi-gm looks programs and drums up by number", (t) => {
	t.is(getMidiProgram(0, 0).name, "Acoustic Grand Piano");
	t.is(getMidiProgram(73, 3).name, "Flute");
	t.is(getMidiProgram(38, 9).name, "Acoustic Snare");
	t.is(getMidiProgram(20, 9), null);
	t.is(MIDI_INSTRUMENTS_MAP.size, 128);
	t.is(MIDI_PERCUSSIONS_MAP.size, 47);
});
