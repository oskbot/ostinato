/*
  Chord kinds: the eight recipes in chords.js (QUALITIES), as things to learn.
  A kind is its steps; every chord of it is the same steps from another root.
  Pure data and helpers, no DOM. The pages, the library and search use it.
*/
import { QUALITIES, parseChord, pretty } from "./chords.js";
import { intervalBySemis } from "./intervals.js";
import { ROOTS, pcOf } from "./scales.js";

// minor chords on these two read as sharps (C♯m, G♯m), the way musicians write them
const MINOR_ROOTS = ROOTS.map((r) => ({ Db: "C#", Ab: "G#" })[r] || r);

const TEXT = {
	"": {
		id: "major",
		aka: [],
		about: "Three notes: a root, a major 3rd above it, and a 5th on top. The happy, settled sound most songs come home to.",
		more: "In a major key, the chords on the 1st, 4th and 5th notes of the scale are major: in C they're C, F and G. Thousands of songs use only those three. Look at the gaps: a major 3rd at the bottom, a minor 3rd on top, and together they make a perfect 5th.",
	},
	m: {
		id: "minor",
		aka: ["min", "−"],
		about: "Like major, but the middle note sits one key lower. That one key turns the light down.",
		more: "In a major key, the chords on the 2nd, 3rd and 6th notes are minor: Dm, Em and Am in C. Every major chord has a minor partner that shares two of its notes: Am (A C E) and C (C E G) share C and E, which is why they sit so well side by side.",
	},
	7: {
		id: "dominant-seventh",
		aka: [],
		about: "A major chord with a minor 7th on top. It leans forward and wants to land, usually on the chord a 5th below it. The blues lives on it.",
		more: "It's called dominant because it's built on the 5th note of a key, the dominant: in C that's G7. Its 3rd and 7th (B and F in G7) are a tritone apart, and each slides one key into C major. In a blues, every chord can be a 7th chord.",
	},
	maj7: {
		id: "major-seventh",
		aka: ["Δ7", "M7"],
		about: "A major chord with a major 7th on top, one key below the octave. The top note rubs softly against the root, and that soft rub is the sound.",
		more: "In a major key it's built on the 1st and 4th notes: Cmaj7 and Fmaj7 in C. Jazz ballads, bossa nova and a lot of soul end on it. Also written Δ7 or M7. Don't mix it up with plain 7: maj7 has the major 7th, 7 has the minor one.",
	},
	m7: {
		id: "minor-seventh",
		aka: ["min7", "−7"],
		about: "A minor chord with a minor 7th on top. Softer than plain minor: relaxed rather than sad.",
		more: "In a major key it's built on the 2nd, 3rd and 6th notes: Dm7, Em7 and Am7 in C. Dm7 is the ii of the jazz ii–V–I: Dm7 → G7 → Cmaj7. Am7 has exactly the same keys as C6; the note in the bass decides which one you hear.",
	},
	6: {
		id: "major-sixth",
		aka: [],
		about: "A major chord with a major 6th on top. Sweet and a bit old-fashioned: the last chord of many swing tunes.",
		more: "C6 is C E G A, the same four keys as Am7. Where modern jazz ends a song on maj7, older pop and swing end on 6. The 6th isn't a stacked 3rd like the other notes, it's added on, so some books call it an added-sixth chord.",
	},
	m7b5: {
		id: "half-diminished",
		aka: ["ø", "ø7"],
		about: "A minor chord with its 5th one key lower, and a minor 7th on top. It sounds like a question, and usually leads to a dominant 7th.",
		more: "It's built on the 7th note of a major key (Bm7♭5 in C) and on the 2nd of a minor key, where it starts the minor ii–V–i: Bm7♭5 → E7 → Am. Half-diminished because it's a diminished chord (two minor 3rds) with a minor 7th, not the diminished one. Written ø or ø7.",
	},
	dim7: {
		id: "diminished-seventh",
		aka: ["°7"],
		about: "Only minor 3rds, stacked: every note is three keys from the next. It has no home, so it can lead anywhere.",
		more: "Because every gap is the same, the same four keys make four of these chords: Cdim7, E♭dim7, G♭dim7 and Adim7 are one sound with a different name. So there are only three different ones. Its top note is a diminished 7th, which falls on the same key as a major 6th. Written °7. It often slips in a half step below the chord it leads to.",
	},
};

/** names for the notes of a recipe, as intervals above the root (with the interval page they link to) */
const STEP = { 3: "minor 3rd", 4: "major 3rd", 6: "flat 5th", 7: "perfect 5th", 9: "major 6th", 10: "minor 7th", 11: "major 7th" };

// simplest first (object keys like "6" and "7" would sort before the rest)
const ORDER = ["", "m", "7", "maj7", "m7", "6", "m7b5", "dim7"];
export const KINDS = ORDER.map((symbol) => {
	const q = QUALITIES[symbol];
	const t = TEXT[symbol];
	return {
		...t,
		symbol,
		name: q.name[0].toUpperCase() + q.name.slice(1),
		mood: q.mood,
		steps: q.steps,
		recipe: q.steps.map((s, i) => ({
			steps: s,
			name: i === 0 ? "root" : symbol === "dim7" && s === 9 ? "diminished 7th" : STEP[s],
			interval: i === 0 ? null : intervalBySemis(s)?.id,
		})),
	};
});
export const kindById = (id) => KINDS.find((k) => k.id === id);
export const kindBySymbol = (symbol) => KINDS.find((k) => k.symbol === symbol);

/** the twelve roots a kind is written on, spelled as musicians usually do */
export const rootsOf = (kind) => (["m", "m7", "m7b5"].includes(kind.symbol) ? MINOR_ROOTS : ROOTS);
/** a kind's root for a pitch class or any spelling of it: rootFor(minor, "Db") is "C#" */
export const rootFor = (kind, root) => rootsOf(kind).find((r) => pcOf(r) === pcOf(root)) || "C";
/** "C#" + minor-seventh -> "C#m7" */
export const symbolOf = (kind, root) => rootFor(kind, root) + kind.symbol;

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const lower = (s) => s[0].toLowerCase() + s.slice(1);
const a = (name) => (/^[aeiou]/i.test(name) ? "an " : "a ") + name;

/**
 * the kinds one note away, with what to do, in plain words, on a root:
 * [{ kind, text: "Leave off the major 7th, B, and it's major." }]
 */
export const neighbours = (kind, root = "C") => {
	const c = parseChord(symbolOf(kind, root));
	const here = { notes: c.notes.map(pretty) };
	const out = [];
	for (const other of KINDS) {
		if (other === kind) continue;
		const there = { notes: parseChord(symbolOf(other, root)).notes.map(pretty) };
		const [s, o] = [kind.steps, other.steps];
		const it = /th$/.test(other.name) ? a(lower(other.name)) : lower(other.name);
		if (o.length === s.length - 1 && same(o, s.slice(0, -1))) {
			const top = kind.recipe.at(-1);
			out.push({ kind: other, text: `Leave off the ${top.name}, ${here.notes.at(-1)}, and it's ${it}.` });
		} else if (s.length === o.length - 1 && same(s, o.slice(0, -1))) {
			const top = other.recipe.at(-1);
			out.push({ kind: other, text: `Add ${a(top.name)}, ${there.notes.at(-1)}, on top, and it's ${it}.` });
		} else if (s.length === o.length) {
			const diff = s.map((x, i) => o[i] - x).filter((d) => d !== 0);
			const i = s.findIndex((x, j) => x !== o[j]);
			if (diff.length === 1 && Math.abs(diff[0]) === 1) {
				const way = diff[0] < 0 ? "Lower" : "Raise";
				out.push({ kind: other, text: `${way} the ${kind.recipe[i].name}, ${here.notes[i]}, a half step to ${there.notes[i]}, and it's ${it}.` });
			}
		}
	}
	// the same keys from another root: C6 is Am7
	for (const other of KINDS)
		if (other.steps.length === kind.steps.length)
			kind.steps.forEach((x, n) => {
				if (n === 0 || other === kind) return;
				const turned = kind.steps.map((y) => (y - x + 12) % 12).sort((p, q) => p - q);
				if (!same(turned, other.steps)) return;
				const sym = symbolOf(other, c.notes[n]);
				out.push({ kind: other, root: rootFor(other, c.notes[n]), text: `Start from its ${kind.recipe[n].name}, ${here.notes[n]}: the same keys are ${parseChord(sym).label}, ${a(lower(other.name))}.` });
			});
	return out;
};
