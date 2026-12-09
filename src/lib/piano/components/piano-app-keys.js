/* <piano-app>'s keys as numbers: the octaves it holds, white keys counted from the lowest, note names. */
export const LINGER = 3000; // ms what you let go of stays in the bar
export const MIN_OCTAVE = 1;
export const MAX_OCTAVE = 8;
export const LOW = MIN_OCTAVE * 12; // first key held by the keyboard
export const KEY_WIDTH = 48; // px a white key aims for
const isWhite = (m) => ![1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);
/* white keys counted from the lowest key; a black key counts as the white below it */
export const whiteIndex = (m) => {
	let n = 0;
	for (let i = LOW; i < m; i++) if (isWhite(i)) n++;
	return isWhite(m) ? n : n - 1;
};
export const whiteAt = (index) => {
	let n = -1;
	for (let m = LOW; ; m++) if (isWhite(m) && ++n === index) return m;
};
export const TOTAL_WHITE = (MAX_OCTAVE - MIN_OCTAVE + 1) * 7;
export const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
