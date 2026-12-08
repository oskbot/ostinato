/* The twelve notes (pitch classes): each key in the octave, the names it goes by
   and how to find it on the keys. Pure data; the note pages and search use it. */
import { ROOTS, pcOf } from "./scales.js";
import { NAMES } from "./chords.js";

// how to find each key: by the groups of two and three black keys
const WHERE = [
	"The white key just left of the two black keys.",
	"The first of the two black keys.",
	"The white key between the two black keys.",
	"The second of the two black keys.",
	"The white key just right of the two black keys.",
	"The white key just left of the three black keys.",
	"The first of the three black keys.",
	"The white key between the first and second of the three black keys.",
	"The middle one of the three black keys.",
	"The white key between the second and third of the three black keys.",
	"The last of the three black keys.",
	"The white key just right of the three black keys, the last before C.",
];

export const NOTES = ROOTS.map((name) => {
	const pc = pcOf(name);
	const sharp = NAMES[pc];
	return {
		id: name.replace("#", "sharp"),
		name,
		pc,
		black: sharp.includes("#"),
		// a black key has two names: C♯ is D♭
		spellings: sharp === name ? [name] : sharp.includes("#") ? [sharp, ["Db", "Eb", "Gb", "Ab", "Bb"].includes(name) ? name : ROOTS[pc]] : [name],
		where: WHERE[pc],
		midi: 60 + pc,
	};
}).map((n) => ({ ...n, spellings: [...new Set(n.black ? [NAMES[n.pc], ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"][n.pc]] : [n.name])] }));

export const noteById = (id) => NOTES.find((n) => n.id === id);
/** any spelling (C#, Db, B#…) to its note */
export const noteOf = (name) => NOTES.find((n) => n.pc === pcOf(name));
