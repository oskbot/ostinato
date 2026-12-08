/*
  Riffs from songs, as clips (src/lib/music/clip.js): one clip per hand,
  so the Sketchpad opens them and <jam-band riff> plays them over its drums.

  A riff is { id, title, artist, bpm, feel, clips: { piano, bass }, chords }.
  chords: per bar, the chord symbols in the order they come; a clip has no
  place for them (a gap in the format), so they travel beside it, for the
  band to show. They are what the score says, written as text: C9 is a
  name here, not something the chord library knows yet.
*/
import { tidy } from "./clip.js";

const STEPS = 16;

/*
  One bar of a two-hand riff where every bar has the same rhythm:
  bass on `bassAt` (with lengths), stabs on `stabAt` (each `stabLen` long).
  bass: one midi per hit; stabs: one chord (a list of midi) per hit.
*/
const bars = (list, { bassAt, stabAt, stabLen }) => {
	const piano = [];
	const bass = [];
	list.forEach((b, i) => {
		const at = i * STEPS;
		b.bass.forEach((midi, j) => bass.push({ midi, step: at + bassAt[j][0], len: bassAt[j][1] }));
		b.stabs.forEach((chord, j) => chord.forEach((midi) => piano.push({ midi, step: at + stabAt[j], len: stabLen })));
	});
	return { piano, bass };
};

/*
  Gypsy Woman (She's Homeless), Crystal Waters, 1991: the organ riff and
  its bass, bars 1–8 (bars 9–16 repeat them under the vocal, left out here).
  Read off an engraved score: the rhythm and the chord names are sure, the
  right-hand voicings medium-low confidence, the tempo (about 120) from memory.
  The score's left hand is octaves (A1+A2…); here it is the upper note alone.
  Bass: a quarter on step 0, then dotted eighths on 4, 7, 10, 13.
  Stabs: an eighth rest, then five short chords on 2, 5, 8, 11, 14, each a
  sixteenth after a bass note: the hands take turns.
*/
/*
  Every stab sits between G3 and F4, seven white keys, so the right hand never
  moves and a phone held upright shows them all. The score has some of them
  wider (D F A, E G B♭ D, D G♯ B E, E♭ G B♭ D♭); these are the same notes
  turned over (inversions), the top one moved down an octave.
*/
const G3 = 55, Ab3 = 56, A3 = 57, Bb3 = 58, B3 = 59, C4 = 60, Db4 = 61, D4 = 62, Eb4 = 63, E4 = 64, F4 = 65;
const Am7 = [G3, C4, E4]; // a C major shape: the A in the bass makes it Am7
const Bbmaj7 = [A3, D4, F4]; // D minor over Bb (score: D F A)
const Gm7 = [G3, Bb3, D4, F4];
const C9 = [G3, Bb3, D4, E4]; // no root: the bass has C (score: E G Bb D)
const Dm7 = [A3, C4, F4]; // F major over D
const Dm7b = [C4, D4, F4];
const E7 = [Ab3, B3, D4, E4]; // (score: D G# B E)
const Eb7 = [G3, Bb3, Db4, Eb4]; // (score: Eb G Bb Db)
const x = (n, chord) => Array(n).fill(chord);

const BAR1 = { bass: [45, 45, 46, 46, 46], stabs: [...x(2, Am7), ...x(3, Bbmaj7)], chords: ["Am7", "Bbmaj7"] };
const BAR3 = { bass: [50, 50, 50, 50, 50], stabs: [...x(2, Dm7), ...x(3, Dm7b)], chords: ["Dm7"] };
const GYPSY = [
	BAR1,
	{ bass: [43, 43, 48, 48, 48], stabs: [...x(2, Gm7), ...x(3, C9)], chords: ["Gm7", "C9"] },
	BAR3,
	// the score walks down D, B, Bb in three eighths on about 11, 13, 15 (six notes in the bar);
	// here it keeps the five hits every other bar has: D D D B Bb, into the A of bar 5
	{ bass: [50, 50, 50, 47, 46], stabs: BAR3.stabs, chords: ["Dm7"] },
	BAR1,
	// E7 for two stabs, Eb7 for one, then back to Dm7: D# and D slide the bass down under them
	{ bass: [52, 52, 51, 50, 50], stabs: [...x(2, E7), Eb7, ...x(2, Dm7)], chords: ["E7", "Eb7", "Dm7"] },
	BAR3,
	BAR3,
];

const RHYTHM = { bassAt: [[0, 4], [4, 3], [7, 3], [10, 3], [13, 3]], stabAt: [2, 5, 8, 11, 14], stabLen: 2 };
const gypsy = bars(GYPSY, RHYTHM);
const clip = (notes, program) => tidy({ bpm: 120, beats: 4, steps: STEPS, bars: GYPSY.length, program, notes });

export const RIFFS = {
	"gypsy-woman": {
		id: "gypsy-woman",
		title: "Gypsy Woman",
		artist: "Crystal Waters",
		bpm: 120,
		feel: "house",
		// the organ first: a link opens its first clip in the Sketchpad
		clips: { piano: clip(gypsy.piano, 17), bass: clip(gypsy.bass, 38) }, // percussive organ, synth bass 1
		chords: GYPSY.map((b) => b.chords),
	},
};

export const riff = (id) => RIFFS[id] || null;

/** the bars of a riff to loop: "1 3", "1-4", "1-4 6"; all of them when left out. 0-based, in order given */
export const pickBars = (text, count) => {
	const out = [];
	for (const w of String(text || "").split(/[\s,]+/).filter(Boolean)) {
		const m = w.match(/^(\d+)(?:-(\d+))?$/);
		if (!m) continue;
		const a = Number(m[1]), b = Number(m[2] || m[1]);
		for (let i = a; i <= b; i++) if (i >= 1 && i <= count) out.push(i - 1);
	}
	return out.length ? out : Array.from({ length: count }, (_, i) => i);
};

/** one bar of a clip, steps from the bar's start: [{ step, len, midi, vel }] */
export const barOf = (clip, bar) => {
	const from = bar * clip.steps;
	return clip.notes.filter((n) => n.step >= from && n.step < from + clip.steps).map((n) => ({ ...n, step: n.step - from }));
};
