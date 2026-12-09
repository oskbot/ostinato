/* Intervals: the distance between two notes, in half steps (keys, black and
   white, counted from one to the next). Every chord and scale is made of them.
   Pure data; the pages, cards and previews are built from it. */
import { NAMES } from "./chords.js";
import { pcOf, LETTERS, spellAs } from "./scales.js";

export const INTERVALS = [
	{ id: "minor-2nd", semis: 1, name: "Minor 2nd", short: "♭2", mood: "tense, rubbing", about: "The very next key. Played together the two notes rub; one after the other they creep, like the shark music in Jaws.", song: "Jaws theme" },
	{ id: "major-2nd", semis: 2, name: "Major 2nd", short: "2", mood: "a step", about: "Two keys up, one in between. The plain step of most melodies: sing Happy Birthday and the jump on “py Birth” is one.", song: "Happy Birthday" },
	{ id: "minor-3rd", semis: 3, name: "Minor 3rd", short: "♭3", mood: "dark, sad", about: "Three half steps. Put it on top of a root and the chord turns minor. The riff of Smoke on the Water opens with one.", song: "Smoke on the Water", inChords: ["Am", "Em", "Dm"] },
	{ id: "major-3rd", semis: 4, name: "Major 3rd", short: "3", mood: "bright, open", about: "Four half steps. On top of a root it makes the chord major. When the Saints Go Marching In starts with it.", song: "When the Saints Go Marching In", inChords: ["C", "F", "G"] },
	{ id: "perfect-4th", semis: 5, name: "Perfect 4th", short: "4", mood: "open, calling", about: "Five half steps. Sounds like a call to start: Here Comes the Bride opens with one. Pianists like stacking them for an open, modern sound.", song: "Here Comes the Bride" },
	{ id: "tritone", semis: 6, name: "Tritone", short: "♭5", mood: "unstable, wants to move", about: "Six half steps, exactly half an octave. It doesn't sit still. In G7 it's the B and F, and its pull back to C and E is what makes the chord lead home. The Simpsons theme starts on it.", song: "The Simpsons theme", inChords: ["G7"] },
	{ id: "perfect-5th", semis: 7, name: "Perfect 5th", short: "5", mood: "strong, hollow", about: "Seven half steps. Root and fifth with no third is the power chord of every grunge record: neither happy nor sad, just loud. Star Wars opens with it.", song: "Star Wars theme", inChords: ["C", "Am", "F", "G"] },
	{ id: "minor-6th", semis: 8, name: "Minor 6th", short: "♭6", mood: "yearning", about: "Eight half steps. A wide, aching leap, and the same keys as a major 3rd turned upside down." },
	{ id: "major-6th", semis: 9, name: "Major 6th", short: "6", mood: "sweet, warm", about: "Nine half steps. Sweet and a little old fashioned: My Bonnie Lies Over the Ocean leaps up one at the start.", song: "My Bonnie Lies Over the Ocean" },
	{ id: "minor-7th", semis: 10, name: "Minor 7th", short: "♭7", mood: "bluesy, unfinished", about: "Ten half steps. Add it on top of a major chord and you get the seventh chord of blues and jazz: G7, C7. The old Star Trek theme opens with this leap.", song: "Star Trek theme", inChords: ["G7", "Dm7"] },
	{ id: "major-7th", semis: 11, name: "Major 7th", short: "7", mood: "dreamy, glassy", about: "Eleven half steps, one key short of the octave. Played alone it stings; inside Cmaj7 it glows. That glow is a lot of the Bill Evans sound.", inChords: ["Cmaj7"] },
	{ id: "octave", semis: 12, name: "Octave", short: "8", mood: "the same note, higher", about: "Twelve half steps: the same note name again. Somewhere Over the Rainbow leaps up one on “Some-where”.", song: "Somewhere Over the Rainbow" },
];
export const intervalById = (id) => INTERVALS.find((i) => i.id === id);
export const intervalBySemis = (n) => INTERVALS.find((i) => i.semis === n);

// how many letters above the root an interval's top note takes: a 3rd is always two letters up
// (B major 3rd is D♯, not E♭). Octave repeats the root's letter; the tritone has no single answer
// (augmented 4th or diminished 5th), so it's spelled both ways and the simpler one kept.
const LETTER_STEPS = { "minor-2nd": 1, "major-2nd": 1, "minor-3rd": 2, "major-3rd": 2, "perfect-4th": 3, "perfect-5th": 4, "minor-6th": 5, "major-6th": 5, "minor-7th": 6, "major-7th": 6, octave: 0 };
const accCount = (name) => (/##|bb/.test(name) ? 2 : /#|b/.test(name) ? 1 : 0);
const letterSpelling = (iv, root, pc) => {
	const letterIdx = LETTERS.indexOf(root[0]);
	if (iv.id !== "tritone") return spellAs(LETTERS[(letterIdx + LETTER_STEPS[iv.id]) % 7], pc);
	// augmented 4th vs diminished 5th: whichever needs fewer sharps/flats; ties go to the 5th
	const fourth = spellAs(LETTERS[(letterIdx + 3) % 7], pc);
	const fifth = spellAs(LETTERS[(letterIdx + 4) % 7], pc);
	if (!fourth || !fifth) return fourth || fifth;
	return accCount(fourth) < accCount(fifth) ? fourth : fifth;
};

/* the two notes, from a root: names and midi (root at middle C by default) */
const FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
export const intervalNotes = (iv, root = "C", from = 60) => {
	const r = pcOf(root);
	const pc = (r + iv.semis) % 12;
	// the letter two (a third), four (a fifth) … steps up from the root, with its own accidental
	const top = letterSpelling(iv, root, pc) || (/b/.test(root) ? FLATS[pc] : NAMES[pc]);
	return { names: [root, top], sharps: [NAMES[r], NAMES[pc]], midi: [from + r, from + r + iv.semis] };
};
