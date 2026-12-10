import test from "ava";
import { createTransport } from "../src/lib/audio/transport.js";
import { createPlayer } from "../src/lib/audio/player.js";
import { bandTracks, voiceLead } from "../src/lib/music/projects.js";
import { DRUMS, BASS, PIANO, FEELS, find, hitsAt, bassNotes, pianoNotes } from "../src/lib/music/patterns.js";
import { parseChord } from "../src/lib/music/chords.js";
import { riff, pickBars, barOf } from "../src/lib/music/riffs.js";

/* <jam-band> on the player, against its own scheduler before the player (jam-band-play.js playStep), call for call */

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
const recorder = (log) => ({
	note: (program, midi, t, dur, level) => log.push(["note", program, midi, r6(t), r6(dur), r6(level)]),
	drum: (key, t, level) => log.push(["drum", key, r6(t), r6(level)]),
});

/* the band's own notes of a bar and its step, as they were (jam-band.js barNotes, jam-band-play.js playStep): the reference */
function oldBand(tr, band, sound, log) {
	const barNotes = (i) => {
		const chords = band.chords;
		const chord = chords[i % chords.length];
		const next = chords[(i + 1) % chords.length];
		if (chord.riffBar != null) {
			const at = (notes, level) => notes.map((n) => ({ step: n.step, len: n.len, midi: n.midi, level: ((n.vel ?? 100) / 100) * level }));
			return { chord, next, bass: at(chord.bassNotes, 0.75), piano: at(chord.pianoNotes, 0.4) };
		}
		return { chord, next, bass: bassNotes(band.parts.bass, chord, next), piano: pianoNotes(band.parts.piano, chord, next) };
	};
	const S = band.beats * 4;
	tr.onStep((n, t, _dur, info) => {
		if (n < 0) {
			const inBar = n + S;
			if (inBar % 4) return;
			sound.drum(37, t, 0.9);
			log.push(["count", inBar / 4, r6(t)]);
			return;
		}
		const bar = Math.floor(n / S);
		const inBar = n % S;
		const { bass, piano } = barNotes(bar);
		const stepSec = 60 / (info?.bpm || band.bpm) / 4;
		const programs = band.programs;
		if (!band.muted.has("drums")) for (const h of hitsAt(band.parts.drums.rows, inBar)) sound.drum(h.key, t, h.level);
		if (!band.muted.has("bass")) for (const b of bass) if (b.step === inBar) sound.note(programs.bass, b.midi, t, b.len * stepSec * 0.92, b.level);
		if (!band.muted.has("piano")) for (const p of piano) if (p.step === inBar) sound.note(programs.piano, p.midi, t, p.len * stepSec * 0.95, p.level);
		log.push(["step", n, r6(t)]);
	});
	tr.start({ owner: "band", countIn: band.beats, lead: 0.1, countInClick: false });
}

const partsOf = (feel) => {
	const f = FEELS[feel];
	const d = find(DRUMS, f.drums);
	return { drums: { ...d, rows: { ...d.rows } }, bass: find(BASS, f.bass), piano: find(PIANO, f.piano) };
};
const jam = (symbols, feel, { lead = false, beats = 4, muted = ["piano"], bpm = 70 } = {}) => {
	let chords = symbols.map(parseChord);
	if (lead) chords = voiceLead(chords);
	return { chords, parts: partsOf(feel), programs: FEELS[feel].programs, muted: new Set(muted), beats, bpm };
};
const song = (id, bars, muted) => {
	const r = riff(id);
	const chords = pickBars(bars, r.clips.piano.bars).map((b) => ({ riffBar: b, bassNotes: barOf(r.clips.bass, b), pianoNotes: barOf(r.clips.piano, b) }));
	return { chords, parts: partsOf(r.feel), programs: { bass: r.clips.bass.program, piano: r.clips.piano.program }, muted: new Set(muted), beats: 4, bpm: 96 };
};

const project = (band) => ({ stepsPerBeat: 4, len: band.beats * 4 * band.chords.length, count: { first: [37, 0.9], rest: [37, 0.9] }, tracks: bandTracks(band.chords, band.parts, { programs: band.programs, muted: band.muted, steps: band.beats * 4 }) });

/* the same band, old and new, on the same fake clock; midway: change(band) for both (a part muted, a step tapped) */
const both = (make, { sec = 10, bpmAt = null, change = null } = {}) => {
	const out = [];
	for (const which of ["old", "new"]) {
		const band = make();
		const f = fakeClock();
		const tr = createTransport({ clock: f.clock });
		tr.setBpm(band.bpm);
		tr.setBeats(band.beats);
		tr.setStepsPerBeat(4);
		tr.setSwing(band.parts.drums.swing ?? 0.5);
		const log = [];
		const sound = recorder(log);
		let p;
		if (which === "old") oldBand(tr, band, sound, log);
		else {
			p = createPlayer({ transport: tr, chain: () => ({ sound, open() {}, close() {} }) });
			p.play(project(band), {
				owner: "band",
				countIn: band.beats,
				countInClick: false,
				lead: 0.1,
				quiet: true,
				fade: 0.05,
				onCount: (beat, t) => log.push(["count", beat, r6(t)]),
				onStep: (n, t) => log.push(["step", n, r6(t)]),
			});
		}
		f.run(sec / 2);
		if (bpmAt) tr.setBpm(bpmAt);
		if (change) {
			change(band);
			p?.update("band", project(band));
		}
		f.run(sec / 2);
		out.push(log);
	}
	return out;
};

test("a chord loop (rock, the piano yours): count-in sticks, drums, bass and every step, as before, through a tempo change", (t) => {
	const [old, now] = both(() => jam(["Am", "F", "C", "G"], "rock"), { bpmAt: 90, sec: 20 });
	t.true(old.filter((x) => x[0] === "note").length > 10);
	t.is(old.filter((x) => x[0] === "count").length, 4);
	t.deepEqual(now, old);
});

test("swing, voice-led sevenths, every part sounding", (t) => {
	const [old, now] = both(() => jam(["Dm7", "G7", "Cmaj7", "Cmaj7"], "swing", { lead: true, muted: [], bpm: 90 }));
	t.true(old.some((x) => x[0] === "note" && x[1] === FEELS.swing.programs.piano));
	t.deepEqual(now, old);
});

test("a riff (Gypsy Woman, bars 1 and 3): organ and bass at the band's levels, over the house drums", (t) => {
	const [old, now] = both(() => song("gypsy-woman", "1 3", []));
	t.true(old.some((x) => x[0] === "note" && x[5] < 0.5), "the organ at 0.4");
	t.deepEqual(now, old);
});

test("a riff with both hands yours: only the drums", (t) => {
	const [old, now] = both(() => song("gypsy-woman", "1-4", ["bass", "piano"]));
	t.false(now.some((x) => x[0] === "note"));
	t.deepEqual(now, old);
});

test("a band in 3: twelve steps a bar, the patterns' later steps left out as before", (t) => {
	const [old, now] = both(() => jam(["Em", "D"], "rock", { beats: 3, bpm: 76 }));
	t.is(old.filter((x) => x[0] === "count").length, 3);
	t.deepEqual(now, old);
});

test("mid-play: the bass muted, the piano handed back and a kick tapped in, heard from the next step", (t) => {
	const change = (band) => {
		band.muted = new Set(["bass"]);
		band.parts.drums.rows = { ...band.parts.drums.rows, 36: "x.x.x.x.x.x.x.x." };
	};
	const [old, now] = both(() => jam(["Am", "F", "C", "G"], "rock"), { change });
	const late = old.filter((x) => x[0] === "drum" && x[1] === 36);
	t.true(late.length > 8);
	t.deepEqual(now, old);
});
