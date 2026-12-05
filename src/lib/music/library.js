/*
  The library: every chord the path uses, with what it feels like
  and where you meet it. Lessons link here, and each entry links back.
*/
import { parseChord } from "./chords.js";

const entries = [
	{ symbol: "C", lessons: ["ex/practice/001-triad-c-major", "ex/practice/004-triad-shape", "ex/practice/005-four-chord-loop", "ex/practice/007-jam-with-the-band"], about: "The first chord most people learn: all white keys, C–E–G. Skip a key, play a key, skip a key, play a key." },
	{ symbol: "Am", lessons: ["ex/practice/005-four-chord-loop", "ex/practice/006-the-pull-home", "ex/practice/007-jam-with-the-band"], about: "C major's sad sibling. Same white keys, one step down: A–C–E. It shares two notes with C, which is why they sit so well together." },
	{ symbol: "F", lessons: ["ex/practice/005-four-chord-loop", "ex/practice/006-the-pull-home", "ex/practice/007-jam-with-the-band"], about: "F–A–C, all white keys again. In a loop it's the lift, the chord that opens the door." },
	{ symbol: "G", lessons: ["ex/practice/005-four-chord-loop", "ex/practice/006-the-pull-home", "ex/practice/007-jam-with-the-band"], about: "G–B–D. After it, your ear wants C or Am. That pull is half of all the music you love." },
	{ symbol: "E", lessons: ["ex/practice/006-the-pull-home"], about: "E–G♯–B: your first black key. In A minor it's the dramatic one, it makes Am sound like home when it comes back." },
	{ symbol: "Em", lessons: [], about: "E–G–B, all white keys. Dark and open, a favourite of grunge and of anything played on a guitar." },
	{ symbol: "Dm", lessons: [], about: "D–F–A. The gentle minor chord; in C major it leads nicely to G." },
	{ symbol: "D", lessons: [], about: "D–F♯–A, one black key in the middle. Bright, a guitar favourite." },
];

export const chords = entries.map((e) => ({ ...e, ...parseChord(e.symbol), slug: e.symbol.replace("#", "sharp") }));
export const chordBySlug = (slug) => chords.find((c) => c.slug === slug);
/** library entries a lesson uses */
export const chordsInLesson = (path) => chords.filter((c) => c.lessons.includes(path));
