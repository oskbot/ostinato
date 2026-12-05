/*
  Chords as data: parse a symbol, spell it, voice it.
  Site octave labels run one higher than standard: MIDI 60 is "C5".
*/
export const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLATS = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#" };

/** chord qualities, as semitones above the root */
export const QUALITIES = {
	"": { name: "major", steps: [0, 4, 7], mood: "bright, settled, home" },
	m: { name: "minor", steps: [0, 3, 7], mood: "darker, inward, a little sad" },
	"7": { name: "dominant seventh", steps: [0, 4, 7, 10], mood: "restless, wants to move" },
	maj7: { name: "major seventh", steps: [0, 4, 7, 11], mood: "soft, dreamy, open" },
	m7: { name: "minor seventh", steps: [0, 3, 7, 10], mood: "mellow, smoky" },
};
const INTERVALS = { 0: "root", 3: "minor third", 4: "major third", 7: "fifth", 10: "flat seventh", 11: "major seventh" };

export const pretty = (n) => n.replace("#", "♯");

/** "Am" -> { symbol, root, quality, notes, steps, voicing (midi), bass (midi) } */
export const parseChord = (symbol) => {
	const m = String(symbol).match(/^([A-G])(#|b)?(maj7|m7|m|7)?$/);
	if (!m) return null;
	let root = m[1] + (m[2] || "");
	root = FLATS[root] || root;
	const q = QUALITIES[m[3] || ""];
	const r = NAMES.indexOf(root);
	const pcs = q.steps.map((s) => (r + s) % 12);
	// right hand: lowest voicing with the root at or above E3 (midi 52)
	let low = 48 + r;
	if (low < 52) low += 12;
	return {
		symbol,
		label: pretty(root) + (m[3] || ""),
		root,
		quality: q.name,
		mood: q.mood,
		notes: pcs.map((pc) => NAMES[pc]),
		parts: q.steps.map((s, i) => ({ note: NAMES[pcs[i]], interval: INTERVALS[s], steps: s })),
		voicing: q.steps.map((s) => low + s),
		bass: 36 + r,
	};
};

/** midi -> site label, e.g. 60 -> "C5" */
export const midiLabel = (midi) => NAMES[midi % 12] + (Math.floor(midi / 12));
