/*
  Chords as data: parse a symbol, spell it, voice it.
  Site octave labels run one higher than standard: MIDI 60 is "C5".
*/
export const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const FLATS = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#" };

/** chord qualities, as semitones above the root */
export const QUALITIES = {
	"": { name: "major", steps: [0, 4, 7], mood: "bright, settled, home" },
	m: { name: "minor", steps: [0, 3, 7], mood: "darker, inward, a little sad" },
	"7": { name: "dominant seventh", steps: [0, 4, 7, 10], mood: "restless, wants to move" },
	maj7: { name: "major seventh", steps: [0, 4, 7, 11], mood: "soft, dreamy, open" },
	m7: { name: "minor seventh", steps: [0, 3, 7, 10], mood: "mellow, smoky" },
	6: { name: "major sixth", steps: [0, 4, 7, 9], mood: "sweet, old-fashioned, swinging" },
	m7b5: { name: "half-diminished", steps: [0, 3, 6, 10], mood: "unsettled, a question" },
	dim7: { name: "diminished seventh", steps: [0, 3, 6, 9], mood: "suspense, silent-movie danger" },
};
const INTERVALS = { 0: "root", 3: "minor third", 4: "major third", 6: "flat fifth", 7: "fifth", 9: "sixth", 10: "flat seventh", 11: "major seventh" };

export const pretty = (n) => n.replace(/^([A-G])##/, "$1𝄪").replace(/^([A-G])bb/, "$1𝄫").replace("#", "♯").replace(/^([A-G])b/, "$1♭");

/** "Am" -> { symbol, root, quality, notes, steps, voicing (midi), bass (midi) } */
export const parseChord = (symbol) => {
	const m = String(symbol).match(/^([A-G])(#|b)?(maj7|m7b5|m7|m|7|6|dim7)?$/);
	if (!m) return null;
	let root = m[1] + (m[2] || "");
	root = FLATS[root] || root;
	const q = QUALITIES[m[3] || ""];
	const r = NAMES.indexOf(root);
	const pcs = q.steps.map((s) => (r + s) % 12);
	// spell with flats in flat keys: Bb is B♭–D–F, not A♯–D–F
	const flat = m[2] === "b" || (m[1] === "F" && !m[2]) || (/^m/.test(m[3] || "") && ["C", "D", "G", "F"].includes(m[1]) && !m[2]) || m[3] === "dim7";
	const names = flat ? FLAT_NAMES : NAMES;
	// right hand: lowest voicing with the root at or above E3 (midi 52)
	let low = 48 + r;
	if (low < 52) low += 12;
	return {
		symbol,
		label: pretty(m[1] + (m[2] || "")) + (m[3] || "").replace("b5", "♭5"),
		root: m[1] + (m[2] || ""),
		quality: q.name,
		steps: q.steps,
		mood: q.mood,
		notes: pcs.map((pc) => names[pc]),
		sharps: pcs.map((pc) => NAMES[pc]), // as the keyboard names them, for matching what you play
		parts: q.steps.map((s, i) => ({ note: names[pcs[i]], interval: INTERVALS[s], steps: s })),
		voicing: q.steps.map((s) => low + s),
		bass: 36 + r,
	};
};

/** midi -> site label, e.g. 60 -> "C5" */
export const midiLabel = (midi) => NAMES[midi % 12] + (Math.floor(midi / 12));
