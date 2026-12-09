import test from "ava";
import { toMidi, spell, staffNote, detectChord, describe, momentText, staffLayout, noteValue, degree, parseTimed, formatTimed } from "../src/lib/music/notation.js";
import { parseChord } from "../src/lib/music/chords.js";
import { find, BASS, PIANO, bassNotes, pianoNotes } from "../src/lib/music/patterns.js";

const loop = ["Am", "F", "C", "G"].map(parseChord);
const twoFive = ["Dm7", "G7", "Cmaj7", "Cmaj7"].map(parseChord);

test("names in, midi out", (t) => {
	t.deepEqual(toMidi("C E G"), [60, 64, 67]);
	t.deepEqual(toMidi("G B D F"), [67, 71, 74, 77]);
	t.deepEqual(toMidi("57 60 64"), [57, 60, 64]);
	t.deepEqual(toMidi("C4 Bb3"), [60, 58]);
});
test("spelling follows the chord", (t) => {
	t.is(spell(70, parseChord("Gm")), "Bb");
	t.is(spell(70, parseChord("F#")), "A#");
	t.is(spell(66, parseChord("D")), "F#");
	t.is(spell(61, parseChord("Bb")), "Db"); // outside the chord, flats in a flat chord
});
test("staff places: middle C, Bb, B#", (t) => {
	t.deepEqual(staffNote(60), { letter: "C", acc: 0, octave: 4, diatonic: 28 });
	t.is(staffNote(70, "Bb").diatonic, 4 * 7 + 6);
	t.is(staffNote(60, "B#").octave, 3);
	t.is(staffNote(59, "Cb").octave, 4);
});
test("chord symbols from notes, in any inversion", (t) => {
	t.is(detectChord([57, 60, 64]), "Am");
	t.is(detectChord([60, 64, 67, 71]), "Cmaj7");
	t.is(detectChord([59, 62, 65, 67]), "G7"); // B D F G: G7 with B in the bass
	t.is(detectChord([62, 65, 69, 72]), "Dm7");
	t.is(detectChord([60, 64]), null);
	t.is(degree(48, 45), "♭3");
});
test("the 4-chord loop in every text view", (t) => {
	const piano = loop.map((c) => describe(pianoNotes(find(PIANO, "whole"), c, c), "names", c));
	t.deepEqual(piano, ["A C E", "F A C", "C E G", "G B D"]);
	t.deepEqual(loop.map((c) => describe(pianoNotes(find(PIANO, "whole"), c, c), "chord", c)), ["Am", "F", "C", "G"]);
	t.deepEqual(loop.map((c) => describe(pianoNotes(find(PIANO, "whole"), c, c), "midi", c)), ["57 60 64", "53 57 60", "60 64 67", "55 59 62"]);
	const bass = describe(bassNotes(find(BASS, "roots"), loop[0], loop[1]), "names", loop[0]);
	t.is(bass, "A · A · F");
	t.is(describe(bassNotes(find(BASS, "roots"), loop[0], loop[1]), "midi", loop[0]), "45 · 45 · 41");
	t.is(describe(bassNotes(find(BASS, "roots"), loop[0], loop[1]), "chord", loop[0]), "Am: 1 · 1 · ♭6");
});
test("the swing ii–V–I in every text view, voice-led shapes included", (t) => {
	// G7 voice-led after Dm7: B D F G, still G7
	t.is(momentText([59, 62, 65, 67], "chord", twoFive[1]), "G7");
	t.is(momentText([59, 60, 64, 67], "chord", twoFive[2]), "Cmaj7");
	t.is(momentText([59, 62, 65, 67], "names", twoFive[1]), "B D F G");
	const walk = (i) => bassNotes(find(BASS, "walk"), twoFive[i], twoFive[(i + 1) % 4]);
	t.is(describe(walk(0), "names", twoFive[0]), "D · F · A · F♯");
	t.is(describe(walk(1), "chord", twoFive[1]), "G7: 1 · 3 · 5 · ♭5");
	t.is(describe(walk(0), "midi", twoFive[0]), "38 · 41 · 45 · 42");
	t.is(describe(pianoNotes(find(PIANO, "charleston"), twoFive[0], twoFive[1]), "chord", twoFive[0]), "Dm7 · Dm7");
});
test("staff layout: clef, ledger lines, seconds, stems", (t) => {
	// A minor as voiced: A3 C4 E4 on treble: two ledger lines below
	const am = staffLayout([57, 60, 64].map((midi) => ({ step: 0, len: 16, midi })), { clef: "treble", chord: "Am" });
	t.deepEqual(am.moments[0].heads.map((h) => h.pos), [-4, -2, 0]);
	t.deepEqual(am.moments[0].ledgers, [-2, -4]);
	t.is(am.moments[0].value.head, "whole");
	// the bass A2 sits in the first space of the bass clef
	const bass = staffLayout([{ step: 0, len: 4, midi: 45 }], { clef: "bass" });
	t.is(bass.moments[0].heads[0].pos, 1);
	t.true(bass.moments[0].up);
	// Cmaj7 voice-led B C E G: B and C are a second apart
	const c = staffLayout([59, 60, 64, 67].map((midi) => ({ step: 0, len: 6, midi })), { chord: "Cmaj7", clef: "treble" });
	t.deepEqual(c.moments[0].heads.map((h) => h.side), [0, 1, 0, 0]);
	t.true(c.moments[0].value.dot);
	// F# is written with a sharp
	t.is(staffLayout([{ step: 12, len: 4, midi: 42 }], { clef: "bass", chord: "Dm7" }).moments[0].heads[0].acc, 1);
	t.is(noteValue(2).flags, 1);
});
test("timed notes read from HTML without braces, and back", (t) => {
	const walk = [{ midi: 38, step: 0, len: 4 }, { midi: 41, step: 4, len: 4 }];
	t.deepEqual(parseTimed("38@0+4 41@4+4"), walk);
	t.deepEqual(parseTimed(formatTimed(walk)), walk);
	t.deepEqual(parseTimed("C E G"), [60, 64, 67].map((midi) => ({ step: 0, len: 16, midi })));
	t.deepEqual(parseTimed(JSON.stringify(walk)), walk);
});

test("sounding moments follow the playhead: held notes join, later notes aren't there yet", async (t) => {
	const { soundingMoments } = await import("../src/lib/music/notation.js");
	const notes = [{ on: 0, off: 2000, midi: 60 }, { on: 300, off: 2000, midi: 64 }, { on: 600, off: 2000, midi: 67 }, { on: 2500, off: 2900, midi: 62 }, { on: 2510, off: 2900, midi: 65 }];
	t.deepEqual(soundingMoments(notes, 700).map((m) => m.midi), [[60], [60, 64], [60, 64, 67]]);
	// further on, the next moment arrives: the view follows, not only the first
	t.deepEqual(soundingMoments(notes, 3000).at(-1).midi, [62, 65]);
	t.is(soundingMoments(notes, -1).length, 0);
	// still held (no off) at now
	t.deepEqual(soundingMoments([{ on: 0, midi: 48 }, { on: 100, midi: 52 }], 200).at(-1).midi, [48, 52]);
});
