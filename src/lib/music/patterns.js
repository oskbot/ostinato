/*
  Grooves as data: a part is only its pattern, like a scale is only its steps.
  One bar of 4/4 is 16 steps (sixteenth notes); step 0, 4, 8, 12 are the beats.

  Drums: one string per sound, keyed by its General MIDI percussion key
  (channel 10: 36 kick, 38 snare, 42 closed hat…), one character per step:
    "."  rest    "x"  hit    "X"  accent    "o"  ghost (soft)

  Bass and piano: notes relative to the bar's chord, [step, tone, length, level].
    tone  "1" root, "3" third, "5" fifth, "7" seventh, "8" octave,
          "next" the next chord's root, ">" a half step into it,
          "chord" the whole chord as the band voices it (piano)
    length in steps (4 is a quarter note), level 0–1

  swing: where the off-beat eighth lands inside its beat: 0.5 straight, 2/3 triplet swing.
*/

import { GM_DRUMS } from "../piano/synths/gm-names.js";

/* General MIDI percussion, keys 35–81, named as the spec does (the same list the GM drum kit plays) */
export const DRUM_NAMES = Object.fromEntries(GM_DRUMS.map((d) => [d.key, d.name]));
/* what a drummer calls them, for row labels on a phone */
export const DRUM_SHORT = {
	35: "Kick 2", 36: "Kick", 37: "Stick", 38: "Snare", 39: "Clap", 40: "Snare 2", 41: "Floor tom", 42: "Hat",
	43: "Floor tom 2", 44: "Foot hat", 45: "Low tom", 46: "Open hat", 47: "Mid tom", 48: "High tom 2",
	49: "Crash", 50: "High tom", 51: "Ride", 53: "Bell", 54: "Tambourine", 56: "Cowbell", 57: "Crash 2",
	59: "Ride 2", 70: "Shaker", 75: "Clave",
};
export const drumName = (key) => DRUM_SHORT[key] || DRUM_NAMES[key] || `Drum ${key}`;

export const LEVELS = { ".": 0, x: 0.7, X: 1, o: 0.35 };

export const DRUMS = [
	{
		id: "rock",
		name: "Rock",
		swing: 0.5,
		// hats on eighths, kick on 1, the "and" of 2 and 3, snare on 2 and 4
		rows: { 42: "X.x.X.x.X.x.X.x.", 38: "....X.......X...", 36: "X.....x.X......." },
	},
	{
		id: "swing",
		name: "Swing",
		swing: 2 / 3,
		// ride "ding, ding-a ding, ding-a", hi-hat foot on 2 and 4, kick left for you to add
		rows: { 51: "x...X.x.x...X.x.", 44: "....x.......x...", 36: "................" },
	},
	{
		id: "four",
		name: "Four on the floor",
		swing: 0.5,
		rows: { 42: "x.x.x.x.x.x.x.x.", 46: "..x...x...x...x.", 39: "....X.......X...", 36: "X...X...X...X..." },
	},
	{
		id: "bossa",
		name: "Bossa nova",
		swing: 0.5,
		rows: { 42: "x.xxx.xxx.xxx.xx", 37: "x..x..x...x..x..", 36: "X..xX..xX..xX..x" },
	},
	{
		id: "ballad",
		name: "Ballad",
		swing: 0.5,
		rows: { 42: "x.x.x.x.x.x.x.x.", 37: "....x.......x...", 36: "X.......X..o...." },
	},
];

export const BASS = [
	{ id: "roots", name: "Roots", notes: [[0, "1", 6, 0.7], [8, "1", 6, 0.7], [14, "next", 2, 0.5]] },
	{ id: "walk", name: "Walking", notes: [[0, "1", 4, 0.75], [4, "3", 4, 0.6], [8, "5", 4, 0.6], [12, ">", 4, 0.6]] },
	{ id: "eighths", name: "Driving eighths", notes: [0, 2, 4, 6, 8, 10, 12, 14].map((s) => [s, "1", 2, s % 4 ? 0.5 : 0.65]) },
	{ id: "fifths", name: "Root–fifth", notes: [[0, "1", 6, 0.7], [6, "5", 2, 0.5], [8, "8", 6, 0.6], [14, "5", 2, 0.5]] },
];

export const PIANO = [
	{ id: "whole", name: "Whole notes", notes: [[0, "chord", 16, 0.4]] },
	{ id: "charleston", name: "Charleston", notes: [[0, "chord", 6, 0.4], [6, "chord", 2, 0.35]] },
	{ id: "quarters", name: "Quarters", notes: [0, 4, 8, 12].map((s) => [s, "chord", 3, s % 8 ? 0.3 : 0.38]) },
	{ id: "offbeats", name: "Off-beats", notes: [2, 6, 10, 14].map((s) => [s, "chord", 2, 0.35]) },
];

/* each feel brings its band, and the General MIDI programs it plays bass and piano on */
export const FEELS = {
	rock: { drums: "rock", bass: "roots", piano: "whole", programs: { bass: 33, piano: 4 } }, // finger bass, electric piano
	swing: { drums: "swing", bass: "walk", piano: "charleston", programs: { bass: 32, piano: 0 } }, // upright bass, grand piano
	house: { drums: "four", bass: "eighths", piano: "offbeats", programs: { bass: 38, piano: 17 } }, // synth bass, percussive organ
};

export const find = (list, id) => list.find((p) => p.id === id) || list[0];

/* drums: every hit of a bar, { key, step, level } */
export const drumHits = (rows) =>
	Object.entries(rows).flatMap(([key, line]) =>
		[...line].flatMap((c, step) => (LEVELS[c] ? [{ key: Number(key), step, level: LEVELS[c] }] : [])),
	);

/* drums: the hits of one step */
export const hitsAt = (rows, step) =>
	Object.entries(rows).flatMap(([key, line]) => {
		const c = line[step % line.length];
		return LEVELS[c] ? [{ key: Number(key), step, level: LEVELS[c] }] : [];
	});

/* tap a step: on becomes off, off becomes "x" (or the given char); returns new rows */
export const toggleStep = (rows, key, step, char = "x") => {
	const line = rows[key] || ".".repeat(16);
	const c = LEVELS[line[step]] ? "." : char;
	return { ...rows, [key]: line.slice(0, step) + c + line.slice(step + 1) };
};

/* where a step falls inside the bar, in steps, once swung: the off-beat eighth moves to `swing` of the beat */
export const swungStep = (step, swing = 0.5) => {
	const beat = Math.floor(step / 4);
	const at = step % 4;
	const pos = [0, swing / 2, swing, swing + (1 - swing) / 2][at];
	return beat * 4 + pos * 4;
};

/* a tone of the pattern, as midi, for a chord { bass, steps } and the next one */
export const toneMidi = (tone, chord, next = chord) => {
	const third = chord.steps.find((s) => s === 3 || s === 4) ?? 4;
	const fifth = chord.steps.find((s) => s >= 6 && s <= 8) ?? 7;
	const seventh = chord.steps.find((s) => s >= 9 && s <= 11) ?? 12;
	switch (tone) {
		case "1": return chord.bass;
		case "3": return chord.bass + third;
		case "5": return chord.bass + fifth;
		case "7": return chord.bass + seventh;
		case "8": return chord.bass + 12;
		case "next": return next.bass;
		case ">": return next.bass + (next.bass > chord.bass ? -1 : 1);
		default: return chord.bass;
	}
};

/* bass: the notes of one bar, { step, len, midi, level } */
export const bassNotes = (pattern, chord, next) =>
	pattern.notes.map(([step, tone, len, level]) => ({ step, len, level, midi: toneMidi(tone, chord, next) }));

/* piano: the notes of one bar, one entry per key, { step, len, midi, level } */
export const pianoNotes = (pattern, chord, next) =>
	pattern.notes.flatMap(([step, tone, len, level]) =>
		(tone === "chord" ? chord.voicing : [toneMidi(tone, chord, next) + 24]).map((midi) => ({ step, len, level, midi })),
	);

/* drum rows from an attribute: JSON, or "42:X.x.X.x. 38:....X..." (no braces, so it fits any HTML page) */
export const parseRows = (text) => {
	const s = String(text || "").trim();
	if (s.startsWith("{")) {
		try {
			return JSON.parse(s);
		} catch (e) {
			return {};
		}
	}
	return Object.fromEntries(s.split(/\s+/).filter((w) => /^\d+:[.xXo]+$/.test(w)).map((w) => w.split(":")).map(([k, line]) => [Number(k), line]));
};
/* drum rows -> the attribute form */
export const formatRows = (rows) => Object.entries(rows).map(([k, line]) => `${k}:${line}`).join(" ");
