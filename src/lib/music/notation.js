/*
  Notes written down, four ways: MIDI numbers, English names (C E G),
  jazz chord symbols (Cmaj7, and degrees for single notes) and the staff.
  Pure: no DOM. A note is a midi number; timed notes are { step, len, midi }
  with 16 steps to a bar of 4/4. A chord (from chords.js parseChord) is the
  context that spells them: Bb in a Gm chord, A# in an F#.
*/
import { NAMES, QUALITIES, parseChord, pretty } from "./chords.js";

const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const ROOT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const DEGREES = ["1", "♭2", "2", "♭3", "3", "4", "♭5", "5", "♭6", "6", "♭7", "7"];

export const VIEWS = [
	{ id: "names", name: "Names" },
	{ id: "chord", name: "Chords" },
	{ id: "staff", name: "Staff" },
	{ id: "midi", name: "MIDI" },
];

/** "C E G", "60 64 67", "C4 E4" -> midi; names climb from around middle C */
export const toMidi = (notes) => {
	let prev = null;
	return String(notes || "")
		.trim()
		.split(/[\s,]+/)
		.filter(Boolean)
		.flatMap((n) => {
			if (/^\d+$/.test(n)) return [(prev = Number(n))];
			const m = n.match(/^([A-G])(##|bb|#|b|♯|♭)?(-?\d)?$/);
			if (!m) return [];
			const acc = { "#": 1, "♯": 1, "##": 2, b: -1, "♭": -1, bb: -2 }[m[2]] || 0;
			const pc = (LETTER_PC[m[1]] + acc + 12) % 12;
			// an octave given is standard (C4 is middle C); else the next one up
			if (m[3] !== undefined) return [(prev = (Number(m[3]) + 1) * 12 + LETTER_PC[m[1]] + acc)];
			return [(prev = prev === null ? 60 + pc : prev + ((pc - (prev % 12) + 12) % 12 || 12))];
		});
};

/** the note's name in the chord's spelling: Bb in Gm, A# in F#; outside the chord, sharps unless the chord uses flats */
export const spell = (midi, chord) => {
	const pc = ((midi % 12) + 12) % 12;
	if (chord) {
		const i = chord.sharps.indexOf(NAMES[pc]);
		if (i >= 0) return chord.notes[i];
		if (chord.notes.some((n) => n.slice(1).includes("b"))) return FLAT_NAMES[pc];
	}
	return NAMES[pc];
};

/** a spelled name and its midi -> place on the staff: diatonic step (C4 = 28), accidental, standard octave */
export const staffNote = (midi, name = NAMES[midi % 12]) => {
	const letter = name[0];
	const acc = { "#": 1, "##": 2, b: -1, bb: -2 }[name.slice(1)] || 0;
	const octave = Math.floor((midi - acc - LETTER_PC[letter]) / 12) - 1;
	return { letter, acc, octave, diatonic: octave * 7 + LETTERS.indexOf(letter) };
};

/** degree of a note above a root: "1", "♭3", "5", "♭7" */
export const degree = (midi, root) => DEGREES[(((midi - root) % 12) + 12) % 12];

/** midi notes -> a chord symbol, or null; prefers the lowest note as root */
export const detectChord = (midis) => {
	const pcs = [...new Set(midis.map((m) => ((m % 12) + 12) % 12))];
	if (pcs.length < 3) return null;
	const low = ((Math.min(...midis) % 12) + 12) % 12;
	const roots = [low, ...pcs.filter((p) => p !== low)];
	for (const r of roots)
		for (const [q, { steps }] of Object.entries(QUALITIES)) {
			if (steps.length !== pcs.length) continue;
			if (steps.every((s) => pcs.includes((r + s) % 12))) return ROOT_NAMES[r] + q;
		}
	return null;
};

/**
  notes in time ({ on, off?, midi }, ms) up to now -> what sounded, change by change:
  [{ at, midi: [low..high] }], one for each onset, holding every note still sounding then
  (so an arpeggio held down becomes its chord); a moment that only repeats the last is dropped.
  Notes after now aren't there yet: a replay's playhead is now.
*/
export const soundingMoments = (notes, now = Infinity) => {
	const heard = notes.filter((n) => n.on <= now).sort((a, b) => a.on - b.on);
	const out = [];
	for (const n of heard) {
		const at = n.on;
		const midi = [...new Set(heard.filter((x) => x.on <= at && (x.off ?? now) > at).map((x) => x.midi))].sort((a, b) => a - b);
		const last = out.at(-1);
		if (last && at - last.at < 60) last.midi = midi; // struck together: one moment
		else if (!last || last.midi.join() !== midi.join()) out.push({ at, midi });
	}
	return out;
};

/** timed notes -> sound moments: [{ step, len, midi: [low..high] }] */
export const groupByStep = (events) => {
	const by = new Map();
	for (const e of events) {
		const g = by.get(e.step) || { step: e.step, len: 0, midi: [] };
		g.len = Math.max(g.len, e.len || 0);
		g.midi.push(e.midi);
		by.set(e.step, g);
	}
	return [...by.values()].sort((a, b) => a.step - b.step).map((g) => ({ ...g, midi: g.midi.sort((a, b) => a - b) }));
};

/** a chord symbol or a chord object -> the chord object (or null) */
const chordOf = (c) => (!c ? null : typeof c === "string" ? parseChord(c) : c);

/** the words for one moment in a view */
export const momentText = (midis, view, chord) => {
	chord = chordOf(chord);
	if (view === "midi") return midis.join(" ");
	if (view === "chord") {
		if (midis.length >= 3) {
			const found = detectChord(midis);
			if (chord && found && parseChord(found)?.sharps.slice().sort().join() === chord.sharps.slice().sort().join()) return chord.label;
			return found ? parseChord(found).label : midis.map((m) => pretty(spell(m, chord))).join(" ");
		}
		const root = chord ? chord.bass : null;
		return midis.map((m) => (root === null ? pretty(spell(m, chord)) : degree(m, root))).join(" ");
	}
	return midis.map((m) => pretty(spell(m, chord))).join(" ");
};

/** timed notes -> text in a view; moments are separated by " · " */
export const describe = (events, view = "names", chord) => {
	const moments = groupByStep(events);
	const text = moments.map((g) => momentText(g.midi, view, chord)).join(" · ");
	const c = chordOf(chord);
	// single notes in chord view: name the chord they're degrees of
	if (view === "chord" && c && moments.some((g) => g.midi.length < 3)) return `${c.label}: ${text}`;
	return text;
};

/** a length in steps -> how it's written: head, stem, flags, dot */
export const noteValue = (len) => {
	const values = [
		[16, { head: "whole", stem: false, flags: 0, dot: false }],
		[12, { head: "half", stem: true, flags: 0, dot: true }],
		[8, { head: "half", stem: true, flags: 0, dot: false }],
		[6, { head: "filled", stem: true, flags: 0, dot: true }],
		[4, { head: "filled", stem: true, flags: 0, dot: false }],
		[3, { head: "filled", stem: true, flags: 1, dot: true }],
		[2, { head: "filled", stem: true, flags: 1, dot: false }],
		[1, { head: "filled", stem: true, flags: 2, dot: false }],
	];
	return (values.find(([l]) => len >= l) || values.at(-1))[1];
};

/* bottom line of each clef, as a diatonic step: E4 and G2 */
export const CLEFS = { treble: 4 * 7 + 2, bass: 2 * 7 + 4 };
export const clefFor = (midis) => (midis.reduce((a, b) => a + b, 0) / (midis.length || 1) >= 60 ? "treble" : "bass");

/**
  timed notes -> what to draw on one staff. pos 0 is the bottom line, 8 the top,
  odd numbers are spaces. Ledger lines are listed per moment.
  -> { clef, moments: [{ step, value, up, heads: [{ pos, acc, side, name, midi }], ledgers: [pos] }] }
*/
export const staffLayout = (events, { clef, chord } = {}) => {
	chord = chordOf(chord);
	clef ||= clefFor(events.map((e) => e.midi));
	const bottom = CLEFS[clef];
	const moments = groupByStep(events).map((g) => {
		const heads = g.midi.map((midi) => {
			const name = spell(midi, chord);
			const n = staffNote(midi, name);
			return { midi, name, pos: n.diatonic - bottom, acc: n.acc, side: 0 };
		});
		// a second apart: the upper head steps to the other side of the stem
		heads.forEach((h, i) => {
			if (i && h.pos - heads[i - 1].pos <= 1 && !heads[i - 1].side) h.side = 1;
		});
		const lo = heads[0].pos, hi = heads.at(-1).pos;
		const ledgers = [];
		for (let p = -2; p >= lo; p -= 2) ledgers.push(p);
		for (let p = 10; p <= hi; p += 2) ledgers.push(p);
		// stems go up when the notes sit low, as engravers do
		const up = (lo + hi) / 2 < 4;
		return { step: g.step, len: g.len, value: noteValue(g.len), up, heads, ledgers };
	});
	return { clef, moments };
};

/**
  timed notes from an attribute: JSON, or "midi@step+len" words, "38@0+4 41@4+4" (no braces,
  so it fits any HTML page); a word without @ is a note at step 0 lasting the whole bar
*/
export const parseTimed = (text, steps = 16) => {
	const s = String(text || "").trim();
	if (s.startsWith("[")) {
		try {
			return JSON.parse(s);
		} catch (e) {
			return [];
		}
	}
	if (!s.includes("@")) return toMidi(s).map((midi) => ({ step: 0, len: steps, midi }));
	return s.split(/\s+/).flatMap((w) => {
		const m = w.match(/^(\d+)@(\d+)(?:\+(\d+))?$/);
		return m ? [{ midi: Number(m[1]), step: Number(m[2]), len: Number(m[3] || 1) }] : [];
	});
};
/** timed notes -> the attribute form */
export const formatTimed = (events) => events.map((e) => `${e.midi}@${e.step}+${e.len}`).join(" ");
