/*
  Scales as data. A scale is only its steps: semitones above the root,
  within one octave. Everything else (notes in any key, spelling, the
  W–H pattern, its modes, its chords, which scales share its notes) is
  worked out from that, so adding a scale is adding one line.

  Pure: no DOM, no Svelte. Usable anywhere, tests included.
*/

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARPS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

/** roots you can pick, spelled the way musicians usually write them */
export const ROOTS = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

/** the scales. steps: semitones above the root. Keep `about` honest and short. */
export const SCALES = [
	// the everyday ones
	{ id: "major", name: "Major", family: "Everyday", steps: [0, 2, 4, 5, 7, 9, 11], aka: ["Ionian"], mood: "bright, home", about: "Do re mi. The white keys from C. Most pop, rock and folk melodies live here." },
	{ id: "minor", name: "Natural minor", family: "Everyday", steps: [0, 2, 3, 5, 7, 8, 10], aka: ["Aeolian"], mood: "sad, inward", about: "The white keys from A. The major scale's darker twin: same notes, different home." },
	{ id: "major-pentatonic", name: "Major pentatonic", family: "Everyday", steps: [0, 2, 4, 7, 9], mood: "open, sunny, can't go wrong", about: "The major scale without its two awkward notes. Every note sounds good over the chord, which is why it's the first thing to improvise with. The black keys alone are one." },
	{ id: "minor-pentatonic", name: "Minor pentatonic", family: "Everyday", steps: [0, 3, 5, 7, 10], mood: "bluesy, tough", about: "Five notes, and half of rock and grunge guitar. Play it from E on the white keys and you're near a lot of riffs you know." },
	{ id: "blues", name: "Blues", family: "Everyday", steps: [0, 3, 5, 6, 7, 10], mood: "gritty, crying", about: "Minor pentatonic plus one note, the flat fifth. Lean on it and slide off it; it's the blue note." },
	{ id: "chromatic", name: "Chromatic", family: "Everyday", steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], mood: "all of it", about: "Every key, black and white. Not a sound so much as the whole palette." },

	// the modes: the major scale started from each of its notes
	{ id: "dorian", name: "Dorian", family: "Modes of major", steps: [0, 2, 3, 5, 7, 9, 10], mood: "minor but hopeful", about: "Minor with a raised sixth. The white keys from D. Miles Davis's So What lives in it, and so does a lot of funk and folk." },
	{ id: "phrygian", name: "Phrygian", family: "Modes of major", steps: [0, 1, 3, 5, 7, 8, 10], mood: "dark, Spanish, metal", about: "Minor with a flat second, that half step above the root. The white keys from E." },
	{ id: "lydian", name: "Lydian", family: "Modes of major", steps: [0, 2, 4, 6, 7, 9, 11], mood: "floating, dreamy, film music", about: "Major with a raised fourth. The white keys from F. Sounds like wonder." },
	{ id: "mixolydian", name: "Mixolydian", family: "Modes of major", steps: [0, 2, 4, 5, 7, 9, 10], mood: "major with swagger", about: "Major with a flat seventh. The white keys from G. Rock, folk and the dominant seventh chord's own scale." },
	{ id: "locrian", name: "Locrian", family: "Modes of major", steps: [0, 1, 3, 5, 6, 8, 10], mood: "unstable, no home", about: "The white keys from B. Its fifth is flat, so it never quite lands. Jazz uses it over half-diminished chords." },

	// minor with a twist, and jazz
	{ id: "harmonic-minor", name: "Harmonic minor", family: "Minor and jazz", steps: [0, 2, 3, 5, 7, 8, 11], mood: "dramatic, classical", about: "Natural minor with a raised seventh, so the V chord becomes major and pulls home hard. The gap between the sixth and seventh sounds exotic." },
	{ id: "melodic-minor", name: "Melodic minor", family: "Minor and jazz", steps: [0, 2, 3, 5, 7, 9, 11], aka: ["Jazz minor"], mood: "bittersweet, modern", about: "Minor with a major top half. Jazz players use it and its modes everywhere." },
	{ id: "lydian-dominant", name: "Lydian dominant", family: "Minor and jazz", steps: [0, 2, 4, 6, 7, 9, 10], mood: "bright and restless", about: "Mixolydian with a raised fourth. A fourth mode of melodic minor; the sound of a 7♯11 chord." },
	{ id: "altered", name: "Altered", family: "Minor and jazz", steps: [0, 1, 3, 4, 6, 8, 10], aka: ["Super Locrian"], mood: "maximum tension", about: "Every note that can be bent on a dominant chord, bent. Seventh mode of melodic minor. Play it on G7 and C feels like coming home after a storm." },
	{ id: "bebop-dominant", name: "Bebop dominant", family: "Minor and jazz", steps: [0, 2, 4, 5, 7, 9, 10, 11], mood: "swinging lines", about: "Mixolydian with one extra passing note, so running eighth notes land chord tones on the beat." },
	{ id: "whole-tone", name: "Whole tone", family: "Minor and jazz", steps: [0, 2, 4, 6, 8, 10], mood: "dreamy, weightless", about: "Only whole steps, so nothing feels like home. Debussy loved it; so did Monk." },
	{ id: "diminished-hw", name: "Diminished (half–whole)", family: "Minor and jazz", steps: [0, 1, 3, 4, 6, 7, 9, 10], mood: "tense, symmetrical", about: "Half step, whole step, over and over. Jazz players use it over dominant chords with a flat ninth." },
	{ id: "diminished-wh", name: "Diminished (whole–half)", family: "Minor and jazz", steps: [0, 2, 3, 5, 6, 8, 9, 11], mood: "spooky, symmetrical", about: "Whole step, half step, over and over. The scale of the diminished seventh chord." },

	// around the world. Equal-tempered keys can only approximate many of these;
	// in their own music the tuning and the way notes are bent matter as much as the notes.
	{ id: "tizita-major", name: "Tizita (major)", family: "Ethiopian qenet", steps: [0, 2, 4, 7, 9], mood: "longing, nostalgia", about: "One of the four main Ethiopian qenet (modes). Tizita means memory or longing. On a piano its notes match the major pentatonic; the feeling comes from how it's sung and played." },
	{ id: "tizita-minor", name: "Tizita (minor)", family: "Ethiopian qenet", steps: [0, 2, 3, 7, 8], mood: "deep longing", about: "The minor form of Tizita. A minor third and a flat sixth make it ache." },
	{ id: "bati-major", name: "Bati (major)", family: "Ethiopian qenet", steps: [0, 4, 5, 7, 11], mood: "bright, proud", about: "A qenet named after the town of Bati. Big leaps and half steps make it sound unlike any Western pentatonic." },
	{ id: "bati-minor", name: "Bati (minor)", family: "Ethiopian qenet", steps: [0, 3, 5, 7, 10], mood: "soulful", about: "On a piano its notes match the minor pentatonic; listen to Ethio-jazz to hear how differently it's phrased." },
	{ id: "ambassel", name: "Ambassel", family: "Ethiopian qenet", steps: [0, 1, 5, 7, 8], mood: "solemn, haunting", about: "A qenet named after a mountain region in Ethiopia. Two half steps give it its ancient, mournful colour. Mulatu Astatke built Ethio-jazz on modes like these." },
	{ id: "anchihoye", name: "Anchihoye", family: "Ethiopian qenet", steps: [0, 1, 5, 6, 9], mood: "mysterious, playful", about: "A qenet with two half-step pairs. Sources spell it slightly differently; this is the common piano version." },
	{ id: "hijaz", name: "Hijaz", family: "Middle East and Mediterranean", steps: [0, 1, 4, 5, 7, 8, 10], aka: ["Phrygian dominant", "Freygish"], mood: "desert heat, drama", about: "Phrygian with a major third. The big gap between the second and third is the sound. Heard in Arabic, Turkish, Jewish klezmer and flamenco music, and in Misirlou." },
	{ id: "double-harmonic", name: "Double harmonic", family: "Middle East and Mediterranean", steps: [0, 1, 4, 5, 7, 8, 11], aka: ["Byzantine", "Bhairav", "Hijaz kar"], mood: "exotic, ceremonial", about: "Two of those big gaps, symmetrical. Close to the Indian raga Bhairav." },
	{ id: "hungarian-minor", name: "Hungarian minor", family: "Middle East and Mediterranean", steps: [0, 2, 3, 6, 7, 8, 11], mood: "gypsy, fiery", about: "Harmonic minor with a raised fourth: two big gaps." },
	{ id: "hirajoshi", name: "Hirajoshi", family: "Japan and Indonesia", steps: [0, 2, 3, 7, 8], mood: "still, Japanese koto", about: "A Japanese pentatonic used for tuning the koto. Spare and bittersweet." },
	{ id: "in-sen", name: "In sen", family: "Japan and Indonesia", steps: [0, 1, 5, 7, 10], mood: "austere, temple bell", about: "A Japanese pentatonic with a half step at the bottom." },
	{ id: "iwato", name: "Iwato", family: "Japan and Indonesia", steps: [0, 1, 5, 6, 10], mood: "dark, eerie", about: "A Japanese pentatonic with a flat second and flat fifth." },
	{ id: "pelog", name: "Pelog (approximate)", family: "Japan and Indonesia", steps: [0, 1, 3, 7, 8], mood: "gamelan shimmer", about: "Javanese gamelan tuning, squeezed onto piano keys. Real pelog falls between our notes, and each gamelan is tuned its own way." },
	{ id: "slendro", name: "Slendro (approximate)", family: "Japan and Indonesia", steps: [0, 2, 5, 7, 9], mood: "gamelan, floating", about: "Gamelan's five nearly equal steps. Piano keys can't do equal fifths of an octave, so this is only a sketch of it." },
];

export const FAMILIES = [...new Set(SCALES.map((s) => s.family))];
export const scaleById = (id) => SCALES.find((s) => s.id === id);

/* ---------- pure helpers ---------- */

const pcOf = (name) => {
	const m = /^([A-G])(#{0,2}|b{0,2})$/.exec(name);
	if (!m) return -1;
	return (LETTER_PC[m[1]] + (m[2][0] === "#" ? m[2].length : -m[2].length) + 12) % 12;
};
export { pcOf };

const accidental = (diff) => ({ 0: "", 1: "#", 2: "##", 11: "b", 10: "bb" })[diff];
const spellAs = (letter, pc) => {
	const a = accidental((pc - LETTER_PC[letter] + 12) % 12);
	return a === undefined ? null : letter + a;
};
export { LETTERS, spellAs };

/* degree names for non-seven-note scales: which letter a step usually takes */
const DEGREE = { 0: 1, 1: 2, 2: 2, 3: 3, 4: 3, 5: 4, 6: 5, 7: 5, 8: 6, 9: 6, 10: 7, 11: 7 };
const DEGREE_LABEL = { 0: "1", 1: "♭2", 2: "2", 3: "♭3", 4: "3", 5: "4", 6: "♭5", 7: "5", 8: "♭6", 9: "6", 10: "♭7", 11: "7" };

/**
 * name the notes of a scale from a root.
 * Seven-note scales take one letter each (D dorian: D E F G A B C).
 * Others take the letter of their usual degree, and fall back to plain
 * sharps or flats when that would need a double accidental.
 */
export const spell = (steps, root = "C") => {
	const r = pcOf(root);
	const letter = LETTERS.indexOf(root[0]);
	const fallback = /b/.test(root) || root === "F" ? FLATS : SHARPS;
	const seven = steps.length === 7;
	return steps.map((s, i) => {
		const pc = (r + s) % 12;
		let deg = seven ? i : DEGREE[s] - 1;
		// a raised fourth reads better than a flat fifth when the fifth is there too
		if (!seven && s === 6 && !steps.includes(5)) deg = 3;
		const name = spellAs(LETTERS[(letter + deg) % 7], pc);
		return name && !/##|bb/.test(name) ? name : fallback[pc];
	});
};

/** degree labels, 1 ♭3 4 5 ♭7 … (a seven-note scale reads ♯4 for lydian) */
export const degrees = (steps) =>
	steps.map((s, i) => {
		if (steps.length === 7) {
			const natural = [0, 2, 4, 5, 7, 9, 11][i];
			const d = s - natural;
			return (d < 0 ? "♭".repeat(-d) : "♯".repeat(d)) + (i + 1);
		}
		if (s === 6 && !steps.includes(5)) return "♯4";
		return DEGREE_LABEL[s];
	});

/** the gaps between notes, closing the octave: W W H W W W H */
export const pattern = (steps) =>
	steps.map((s, i) => (steps[i + 1] ?? 12) - s).map((g) => ({ 1: "H", 2: "W", 3: "W+H", 4: "2W" })[g] || String(g));

/** the scale starting from its n-th note (n = 0 is itself) */
export const rotate = (steps, n) => steps.map((_, i) => (steps[(i + n) % steps.length] - steps[n] + 12) % 12);

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** named scales with exactly the same notes, from another of its notes: dorian is major from its 2nd */
export const relatives = (scale) =>
	scale.steps
		.map((_, n) => n)
		.filter((n) => n > 0)
		.map((n) => {
			const other = SCALES.find((s) => s !== scale && same(s.steps, rotate(scale.steps, n)));
			return other && { n, scale: other };
		})
		.filter(Boolean);

/** named scales whose notes are exactly these, from the same root */
export const twins = (scale) => SCALES.filter((s) => s !== scale && same(s.steps, scale.steps));

const TRIADS = { "4,7": "", "3,7": "m", "3,6": "dim", "4,8": "aug" };
const SEVENTHS = { "4,7,11": "maj7", "4,7,10": "7", "3,7,10": "m7", "3,6,10": "m7b5", "3,6,9": "dim7", "3,7,11": "mMaj7", "4,8,11": "maj7#5" };
// the eight chord kinds in the library (kinds.js), matched in non-seven-note scales
const KINDS_3 = [["", [0, 4, 7]], ["m", [0, 3, 7]]];
const KINDS_4 = [["7", [0, 4, 7, 10]], ["maj7", [0, 4, 7, 11]], ["m7", [0, 3, 7, 10]], ["6", [0, 4, 7, 9]], ["m7b5", [0, 3, 6, 10]], ["dim7", [0, 3, 6, 9]]];

const voiceAt = (rootName, intervals) => {
	let low = 48 + pcOf(rootName);
	if (low < 52) low += 12;
	return [low, ...intervals.map((d) => low + d)];
};

const stackFrom = (steps, names, i, offsets) => {
	const n = steps.length;
	const indices = offsets.map((k) => (i + k) % n);
	const intervals = [];
	let prev = 0;
	for (const idx of indices.slice(1)) {
		let d = (steps[idx] - steps[i] + 12) % 12;
		while (d <= prev) d += 12;
		intervals.push(d);
		prev = d;
	}
	const notes = indices.map((idx) => names[idx]);
	return { notes, sharps: notes.map((x) => SHARPS[pcOf(x)]), intervals, midi: voiceAt(names[i], intervals) };
};

/** the chords a scale makes on each degree:
 *  seven-note scales stack every other note (C Dm Em F G Am Bdim);
 *  other scales match library kinds inside the scale first, else show the unnamed scale stack. */
export const chordsOf = (steps, root = "C", sevenths = false) => {
	const n = steps.length;
	if (n < 3 || n >= 12) return [];
	const names = spell(steps, root);
	if (n === 7) {
		return steps.map((_, i) => {
			const { notes, sharps, intervals, midi } = stackFrom(steps, names, i, sevenths ? [0, 2, 4, 6] : [0, 2, 4]);
			const quality = (sevenths ? SEVENTHS : TRIADS)[intervals.join(",")];
			return { degree: i + 1, root: names[i], quality, symbol: quality === undefined ? null : names[i] + quality, notes, sharps, midi };
		});
	}
	const has = new Set(steps);
	const kinds = sevenths ? KINDS_4 : KINDS_3;
	return steps.map((s, i) => {
		const hit = kinds.find(([, ks]) => ks.every((k) => has.has((s + k) % 12)));
		if (hit) {
			const [quality, ks] = hit;
			const notes = ks.map((k) => names[steps.indexOf((s + k) % 12)]);
			return {
				degree: i + 1,
				root: names[i],
				quality,
				symbol: names[i] + quality,
				notes,
				sharps: notes.map((x) => SHARPS[pcOf(x)]),
				midi: voiceAt(names[i], ks.slice(1)),
			};
		}
		const offsets = sevenths && n !== 6 ? [0, 2, 4, 6] : [0, 2, 4];
		const { notes, sharps, intervals, midi } = stackFrom(steps, names, i, offsets);
		const quality = !sevenths ? TRIADS[intervals.join(",")] : undefined;
		return { degree: i + 1, root: names[i], quality, symbol: quality === undefined ? null : names[i] + quality, notes, sharps, midi };
	});
};

/** midi numbers, root at middle C or above, plus the root an octave up */
export const midiOf = (steps, root = "C", from = 60) => {
	const r = from + pcOf(root);
	return [...steps.map((s) => r + s), r + 12];
};

/** everything about a scale in a key */
export const buildScale = (id, root = "C") => {
	const scale = scaleById(id);
	if (!scale) return null;
	const notes = spell(scale.steps, root);
	return {
		...scale,
		root,
		notes,
		sharps: notes.map((n) => SHARPS[pcOf(n)]),
		degrees: degrees(scale.steps),
		pattern: pattern(scale.steps),
		midi: midiOf(scale.steps, root),
	};
};

/**
 * scales that contain all these notes (names), with the roots they work from.
 * Best first: the fewest extra notes, then those whose root is the first note given.
 */
export const scalesWith = (names) => {
	const pcs = [...new Set(names.map(pcOf).filter((p) => p >= 0))];
	if (!pcs.length) return [];
	const out = [];
	for (const s of SCALES) {
		if (s.id === "chromatic") continue;
		for (const root of ROOTS) {
			const r = pcOf(root);
			const have = s.steps.map((x) => (x + r) % 12);
			if (pcs.every((p) => have.includes(p))) out.push({ scale: s, root });
		}
	}
	const first = pcs[0];
	const score = (m) => (m.scale.steps.length - pcs.length) * 2 + (pcOf(m.root) === first ? 0 : 1);
	return out.sort((a, b) => score(a) - score(b));
};
