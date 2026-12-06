/*
  The library: every chord the path uses, with what it feels like
  and where you meet it. Lessons link here, and each entry links back.
*/
import { parseChord } from "./chords.js";

const entries = [
	{ symbol: "C", lessons: ["ex/practice/001-triad-c-major", "ex/ear/001-major-or-minor", "ex/practice/004-triad-shape", "ex/practice/005-four-chord-loop", "ex/practice/007-jam-with-the-band"], about: "The first chord most people learn: all white keys, C–E–G. Skip a key, play a key, skip a key, play a key." },
	{ symbol: "Am", lessons: ["ex/practice/005-four-chord-loop", "ex/practice/006-the-pull-home", "ex/practice/007-jam-with-the-band"], about: "C major's sad sibling. Same white keys, one step down: A–C–E. It shares two notes with C, which is why they sit so well together." },
	{ symbol: "F", lessons: ["ex/practice/005-four-chord-loop", "ex/practice/006-the-pull-home", "ex/practice/007-jam-with-the-band"], about: "F–A–C, all white keys again. In a loop it's the lift, the chord that opens the door." },
	{ symbol: "G", lessons: ["ex/practice/005-four-chord-loop", "ex/practice/006-the-pull-home", "ex/practice/007-jam-with-the-band"], about: "G–B–D. After it, your ear wants C or Am. That pull is half of all the music you love." },
	{ symbol: "E", lessons: ["ex/practice/006-the-pull-home"], about: "E–G♯–B: your first black key. In A minor it's the dramatic one, it makes Am sound like home when it comes back." },
	{ symbol: "Em", lessons: ["ex/practice/008-e-minor"], about: "E–G–B, all white keys. Dark and open, a favourite of grunge and of anything played on a guitar." },
	{ symbol: "Dm", lessons: [], about: "D–F–A. The gentle minor chord; in C major it leads nicely to G." },
	{ symbol: "D", lessons: ["ex/practice/008-e-minor"], about: "D–F♯–A, one black key in the middle. Bright, a guitar favourite." },
	{ symbol: "Cm", lessons: ["ex/ear/001-major-or-minor"], about: "C–E♭–G. C major with the light switched off: only the middle note moves, one key down." },
	{ symbol: "Cmaj7", lessons: ["ex/sevenths/001-seventh-chords", "ex/sevenths/002-two-five-one", "ex/sevenths/003-swing-the-two-five-one"], about: "C major plus B on top. Soft and a bit wistful, the sound of a jazz ballad ending. The B rubs gently against the C, and that rub is the point." },
	{ symbol: "Dm7", lessons: ["ex/sevenths/001-seventh-chords", "ex/sevenths/002-two-five-one", "ex/sevenths/003-swing-the-two-five-one"], about: "D–F–A–C, all white keys. The ii of C major: the chord that starts the journey home." },
	{ symbol: "G7", lessons: ["ex/sevenths/001-seventh-chords", "ex/sevenths/002-two-five-one", "ex/sevenths/003-swing-the-two-five-one"], about: "G–B–D–F. B and F are a tritone apart, the most restless interval there is, and they both want to slide one key to C major. That's the pull of the blues and of every ii–V–I." },
	{ symbol: "Am7", lessons: [], about: "A–C–E–G. A minor softened: the G on top takes the edge off the sadness. Lives everywhere from bossa nova to Radiohead." },
	{ symbol: "Fmaj7", lessons: [], about: "F–A–C–E. Open and floating; the IV chord in C with a little sunlight in it." },
	{ symbol: "Bm7b5", lessons: [], about: "B–D–F–A, half-diminished. The ii of a minor key: it's how standards like Autumn Leaves turn sad." },
	{ symbol: "E7", lessons: [], about: "E–G♯–B–D. The V7 of A minor, the drama before the tears. Black key in it: G♯." },
];

export const chords = entries.map((e) => ({ ...e, ...parseChord(e.symbol), slug: e.symbol.replace("#", "sharp") }));
export const chordBySlug = (slug) => chords.find((c) => c.slug === slug);
/** library entries a lesson uses */
export const chordsInLesson = (path) => chords.filter((c) => c.lessons.includes(path));
