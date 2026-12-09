/*
  A loop cut from a take (free-time notes, ms): what it plays and how.

  loopClip(notes, { from, to, click, bpm, beats })
    notes   the take's own notes [{ on, off, midi, vel }], ms
    from    ms: the first onset in the loop; to: the last onset in it (both from the take)
    click   null when the click was off while you played; else { beat0 } (ms in the take
            of a downbeat: the click's grid) and bpm / beats then
  -> { from, to, play: "free" | "grid", free: { len, notes: [{ at, dur, midi, vel }] },
       grid: { bpm, beats, steps, bars, notes: [{ step, len, midi, vel }] } }

  Off the click the loop is the phrase as played: free timing, its length from the
  first onset to the end of the last note. The grid version is kept beside it
  (for the Sketchpad and a link). On the click, the notes snap to the click's own
  grid (sixteenths from its downbeat) and that is what loops.
*/
import { quantise, MAX_BARS } from "./clip.js";

const MIN_LEN = 250; // ms: a single short note still loops as something

export function loopClip(notes, { from, to, click = null, bpm = 90, beats = 4 } = {}) {
	const take = notes.filter((n) => n.on >= from && n.on <= to).sort((a, b) => a.on - b.on);
	const end = Math.max(...take.map((n) => n.off ?? n.on + 200));
	const free = {
		len: Math.max(MIN_LEN, Math.round(end - from)),
		notes: take.map((n) => ({ at: Math.round(n.on - from), dur: Math.max(30, Math.round((n.off ?? n.on + 200) - n.on)), midi: n.midi, vel: n.vel ?? 100 })),
	};
	const steps = beats * 4;
	let grid;
	if (click && Number.isFinite(click.beat0)) {
		// the click's own grid: sixteenths counted from its downbeat, the loop starting on the bar
		const step = 60000 / bpm / 4;
		const at = (ms) => Math.round((ms - click.beat0) / step);
		const first = Math.floor(at(from) / steps) * steps;
		grid = take.map((n) => ({ step: at(n.on) - first, len: Math.max(1, Math.round(((n.off ?? n.on + 200) - n.on) / step)), midi: n.midi, vel: n.vel ?? 100 }));
	} else {
		grid = quantise(take.map((n) => ({ ...n, on: n.on - from, off: (n.off ?? n.on + 200) - from })), { bpm, steps, beats });
	}
	const bars = Math.min(MAX_BARS, Math.max(1, Math.ceil(Math.max(...grid.map((n) => n.step + n.len)) / steps)));
	grid = grid.filter((n) => n.step >= 0 && n.step < bars * steps);
	return { from, to, play: click ? "grid" : "free", free, grid: { bpm, beats, steps, bars, notes: grid } };
}

/* onsets in a take, for trimming a loop note by note: the distinct note starts, in order */
export const onsets = (notes) => [...new Set(notes.map((n) => n.on))].sort((a, b) => a - b);
