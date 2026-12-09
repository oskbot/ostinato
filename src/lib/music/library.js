/*
  The library's chords: every kind on every root, 8 × 12 = 96, built from
  the recipes in kinds.js. The ones the path uses have their own words and
  the lessons where you meet them; lessons link here, and each entry links back.
  The rest say what they are, plainly, from their kind.
*/
import { parseChord, pretty, NAMES } from "./chords.js";
import { KINDS, rootsOf, kindBySymbol } from "./kinds.js";
import { pcOf } from "./scales.js";

const entries = [
	{ symbol: "C", lessons: ["ex/practice/001-triad-c-major", "ex/ear/001-major-or-minor", "ex/practice/004-triad-shape", "ex/practice/006-two-hands", "ex/practice/007-jam-with-the-band"], about: "The first chord most people learn: all white keys, C–E–G. Skip a key, play a key, skip a key, play a key." },
	{ symbol: "Am", lessons: ["ex/practice/004-triad-shape", "ex/practice/005-the-pull-home", "ex/practice/006-two-hands", "ex/practice/007-jam-with-the-band"], about: "C major's sad sibling. Same white keys, one step down: A–C–E. It shares two notes with C, which is why they sit so well together." },
	{ symbol: "F", lessons: ["ex/practice/004-triad-shape", "ex/practice/005-the-pull-home", "ex/practice/006-two-hands", "ex/practice/007-jam-with-the-band"], about: "F–A–C, all white keys again. In a loop it's the lift, the chord that opens the door." },
	{ symbol: "G", lessons: ["ex/practice/004-triad-shape", "ex/practice/005-the-pull-home", "ex/practice/006-two-hands", "ex/practice/007-jam-with-the-band"], about: "G–B–D. After it, your ear wants C or Am. That pull is half of all the music you love." },
	{ symbol: "E", lessons: ["ex/practice/005-the-pull-home"], about: "E–G♯–B, one black key in the middle. In A minor it's the dramatic one, it makes Am sound like home when it comes back." },
	{ symbol: "Em", lessons: ["ex/practice/008-e-minor"], about: "E–G–B, all white keys. Dark and open, a favourite of grunge and of anything played on a guitar." },
	{ symbol: "Dm", lessons: [], about: "D–F–A. The gentle minor chord; in C major it leads nicely to G." },
	{ symbol: "D", lessons: ["ex/practice/008-e-minor"], about: "D–F♯–A, one black key in the middle. Bright, a guitar favourite." },
	{ symbol: "Cm", lessons: ["ex/practice/003-change-a-third", "ex/ear/001-major-or-minor"], about: "C–E♭–G. C major with the light switched off: only the middle note moves, one key down." },
	{ symbol: "Cmaj7", lessons: ["ex/sevenths/001-seventh-chords", "ex/sevenths/002-two-five-one", "ex/sevenths/003-swing-the-two-five-one"], about: "C major plus B on top. Soft and a bit wistful, the sound of a jazz ballad ending. The B rubs gently against the C, and that rub is the point." },
	{ symbol: "Dm7", lessons: ["ex/sevenths/001-seventh-chords", "ex/sevenths/002-two-five-one", "ex/sevenths/003-swing-the-two-five-one"], about: "D–F–A–C, all white keys. The ii of C major: the chord that starts the journey home." },
	{ symbol: "G7", lessons: ["ex/sevenths/001-seventh-chords", "ex/sevenths/002-two-five-one", "ex/sevenths/003-swing-the-two-five-one"], about: "G–B–D–F. B and F are a tritone apart, the most restless interval there is, and they both want to slide one key to C major. That's the pull of the blues and of every ii–V–I." },
	{ symbol: "Am7", lessons: [], about: "A–C–E–G. A minor softened: the G on top takes the edge off the sadness. Lives everywhere from bossa nova to Radiohead." },
	{ symbol: "Fmaj7", lessons: [], about: "F–A–C–E. Open and floating; the IV chord in C with a little sunlight in it." },
	{ symbol: "Bm7b5", lessons: [], about: "B–D–F–A, half-diminished. The ii of a minor key: it's how standards like Autumn Leaves turn sad." },
	{ symbol: "E7", lessons: [], about: "E–G♯–B–D. The V7 of A minor, the drama before the tears. Black key in it: G♯." },
];

const COUNT = ["No black keys", "One black key", "Two black keys", "Three black keys", "Four black keys"];
const and = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs.at(-1));
// a plain line for a chord nobody wrote about yet: its notes, its kind, its black keys
const about = (c, kind) => {
	const black = c.notes.filter((n) => NAMES[pcOf(n)].includes("#")).map(pretty);
	const odd = c.notes.filter((n) => /^(Cb|Fb|E#|B#)$/.test(n)).map((n) => `${pretty(n)} is the key you know as ${NAMES[pcOf(n)]}.`);
	const mood = kind.mood[0].toUpperCase() + kind.mood.slice(1);
	return [`${c.notes.map(pretty).join("–")}: the ${kind.name.toLowerCase()} chord on ${pretty(c.root)}. ${mood}.`, COUNT[black.length] + (black.length ? `: ${and(black)}.` : "."), ...odd].join(" ");
};

const written = new Map(entries.map((e) => [e.symbol, e]));
const slugOf = (symbol) => symbol.replace("#", "sharp");
/** all 96, kind by kind, each kind from C up */
export const chords = KINDS.flatMap((kind) =>
	rootsOf(kind).map((root) => {
		const symbol = root + kind.symbol;
		const c = parseChord(symbol);
		const e = written.get(symbol);
		return { lessons: [], ...c, ...e, kind: kind.id, written: !!e, about: e?.about || about(c, kind), slug: slugOf(symbol) };
	}),
);
const bySlug = new Map(chords.map((c) => [c.slug, c]));
/** a chord by its slug, or by any spelling of it: "Dbm" finds C♯m */
export const chordBySlug = (slug) => {
	if (bySlug.has(slug)) return bySlug.get(slug);
	const c = parseChord(String(slug).replace("sharp", "#"));
	return c ? chords.find((x) => x.quality === c.quality && pcOf(x.root) === pcOf(c.root)) : undefined;
};
/** the chords of a kind, from C up */
export const chordsOfKind = (id) => chords.filter((c) => c.kind === id);
/** chords with this root (any spelling), one per kind */
export const chordsOnRoot = (root) => chords.filter((c) => pcOf(c.root) === pcOf(root));
/** the lessons that use any chord of a kind */
export const lessonsOfKind = (id) => [...new Set(chordsOfKind(id).flatMap((c) => c.lessons))];
export { kindBySymbol };
/** library entries a lesson uses */
export const chordsInLesson = (path) => chords.filter((c) => c.lessons.includes(path));
