// An ordered set of movable pitches. Only identify things the library actually knows.
import { NAMES } from './chords.js';
import { chordBySlug } from './library.js';
import { detectChord, spell, toMidi } from './notation.js';
import { intervalBySemis } from './intervals.js';
import { ROOTS, pcOf } from './scales.js';

export const tonesOf = text => [...new Set(toMidi(text).filter(m => m >= 0 && m <= 127))].sort((a,b) => a-b);
export const bounds = (midi, i) => [(midi[i-1] ?? -1) + 1, (midi[i+1] ?? 128) - 1];
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// A major third on A is C♯, not D♭. Choose the top letter by interval number.
const letters = 'CDEFGAB', naturals = [0,2,4,5,7,9,11];
const degrees = [0,1,1,2,2,3,3,4,5,5,6,6,7];
function intervalTop(root, semis, pc) {
	const i = (letters.indexOf(root[0]) + degrees[semis]) % 7;
	const sign = {0:'', 1:'#', 2:'##', 10:'bb', 11:'b'}[(pc - naturals[i] + 12) % 12];
	return sign === undefined ? NAMES[pc] : letters[i] + sign;
}
export function identify(midi) {
	if (midi.length === 2) {
		const iv = intervalBySemis(midi[1] - midi[0]);
		if (iv) {
			const root = ROOTS[midi[0] % 12];
			return { interval: iv.id, names: [root, intervalTop(root, iv.semis, midi[1] % 12)], path: `library/intervals/${iv.id}${root === 'C' ? '' : `?key=${encodeURIComponent(root)}`}` };
		}
	}
	const sym = detectChord(midi), chord = sym && chordBySlug(sym);
	return { symbol: chord?.symbol, path: chord && `library/chords/${chord.slug}`, names: midi.map(m => spell(m, chord)) };
}

// The same shape on another root: the nearest move that puts the lowest tone on it.
export function transpose(midi, root) {
	const pc = pcOf(root);
	if (!midi.length || pc < 0) return [...midi];
	let by = (pc - midi[0] % 12 + 12) % 12;
	if (by > 6) by -= 12;
	const next = midi.map(m => m + by);
	return next.every(m => m >= 0 && m <= 127) ? next : [...midi];
}

// In a chord, the interval a tone makes with the lowest one: the moved third, linked.
export function toneInterval(midi, i) {
	if (midi.length < 3 || i < 1) return null;
	const shape = identify([midi[0], midi[i]]);
	return shape.interval ? shape : null;
}

// Key centres in white-key widths, with black keys on the boundary. A narrow
// screen shows a window around the selected tone rather than shrinking targets.
const white = Array.from({length:128}, (_,n) => n).filter(n => !NAMES[n%12].includes('#'));
export const keyPosition = m => white.indexOf(m) < 0 ? white.indexOf(m-1) + 1 : white.indexOf(m) + 0.5;
export function keyWindow(midi, i, width) {
	const count = clamp(Math.floor(width/44), 3, 8);
	const centre = keyPosition(midi[i]);
	const midpoint = (keyPosition(midi[0]) + keyPosition(midi.at(-1))) / 2;
	const aroundSelection = clamp(Math.round(midpoint - count/2), Math.ceil(centre+1-count), Math.floor(centre-1));
	const start = clamp(aroundSelection, 0, white.length-count);
	return { lo:white[start], hi:white[start+count-1], start, count };
}
