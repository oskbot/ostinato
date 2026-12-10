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

/*
  A layer recorded over a loop: the notes you played during one pass, folded onto the loop.
  layerClip(notes, { from, period, pass0, loop })
    notes   the take's own notes (ms); those starting in [from, from + period) are the layer
    period  ms one pass of the loop takes now; pass0: ms in the take when a pass began
    loop    the loop it lies on (its play, free.len and grid)
  -> { from, len: period, play, free: { len, notes: [{ at, dur, midi, vel }] }, grid: { …loop.grid, notes } }
  at is the note's place in the pass, in the loop's own ms (free.len), so it sounds where you played it.
*/
export function layerClip(notes, { from, period, pass0, loop, passes = 1, shift = 0 }) {
	const g = loop.grid;
	const total = g.steps * g.bars;
	const k = Math.max(1, Math.round(passes));
	// the loop's own length: its free length, or on the click its bars at its tempo
	const L = loop.play === "grid" ? (total * 60000) / g.bpm / (g.steps / g.beats) : loop.free.len;
	const scale = L / period;
	const span = period * k;
	// shift: which pass of k the window starts on, so the layer lines up with the loop's own passes
	const phase = (ms) => ((((ms - pass0 + shift * period) % span) + span) % span) * scale;
	const take = notes.filter((n) => n.on >= from && n.on < from + span).sort((a, b) => phase(a.on) - phase(b.on));
	const free = take.map((n) => ({ at: Math.round(phase(n.on)), dur: Math.max(30, Math.round(((n.off ?? n.on + 200) - n.on) * scale)), midi: n.midi, vel: n.vel ?? 100 }));
	// the grid version: on a click loop it's what plays; on a free loop it's kept for the link
	const stepMs = L / total;
	const grid = free.map((n) => ({ step: Math.round(n.at / stepMs) % (total * k), len: Math.max(1, Math.round(n.dur / stepMs)), midi: n.midi, vel: n.vel }));
	const out = { from, len: Math.round(span), play: loop.play, free: { len: L * k, notes: free }, grid: { ...g, bars: g.bars * k, notes: grid } };
	if (k > 1) out.passes = k;
	return out;
}

/*
  A loop and its layers as tracks for the player (audio/player.js): one pass is total steps.
  loopTracks(parts, { loop, free, total, program, drums })
    parts    [{ clip, program?, drums? }]: the loop's clip first, then each layer's (as it plays)
    free     the loop plays as played: each note at its own ms, as a fractional step of the pass
    program, drums: the loop's sound, for a part without its own
  -> [{ program, drums, gate: 0.97, min: 0.05, clips: [{ len: total, notes: [{ step, len, midi, vel }] }] }]
*/
export function loopTracks(parts, { loop, free, total, program, drums }) {
	const notesOf = (clip, steps) => {
		if (!(free && clip.free)) return clip.grid.notes.map((n) => ({ step: n.step % steps, len: n.len, midi: n.midi, vel: n.vel }));
		const stepMs = loop.free.len / total;
		return clip.free.notes
			.filter((n) => n.at < stepMs * steps)
			.map((n) => {
				const k = Math.min(steps - 1, Math.floor(n.at / stepMs));
				return { step: k + (n.at - k * stepMs) / stepMs, len: n.dur / stepMs, midi: n.midi, vel: n.vel };
			});
	};
	// a layer as long as several passes (passes) loops on its own length, in step with the loop
	return parts.map((x) => {
		const steps = total * (x.clip.passes || 1);
		return { program: x.program ?? program, drums: x.drums ?? drums, gate: 0.97, min: 0.05, clips: [{ len: steps, notes: notesOf(x.clip, steps) }] };
	});
}

/*
  A take replayed as it was played: a project the player plays once (audio/player.js), each note at
  its own ms as a fractional step of the clock's tempo, the first REPLAY_LEAD ms after the start, the
  end 500 ms after the last note lets go.
  replayProject(notes, { bpm, stepsPerBeat }) notes: [{ on, off, midi, vel, program }] in order
  -> { bpm, stepsPerBeat, len, once: true, tracks: [{ clips: [{ len, notes: [{ step, len, midi, vel, program, ms }] }] }] }
  ms: how long the note sounded (at least 80), for the keys
*/
export const REPLAY_LEAD = 300;
export function replayProject(notes, { bpm = 90, stepsPerBeat = 4 } = {}) {
	const stepMs = 60000 / bpm / stepsPerBeat;
	const first = notes[0]?.on ?? 0;
	const end = Math.max(first, ...notes.map((n) => n.off ?? n.on));
	const len = Math.ceil((end - first + REPLAY_LEAD + 500) / stepMs) + 1;
	const out = notes.map((n) => ({ step: (n.on - first + REPLAY_LEAD) / stepMs, len: Math.max(0, (n.off ?? n.on) - n.on) / stepMs, midi: n.midi, vel: n.vel, program: n.program, ms: Math.max(80, (n.off ?? n.on) - n.on) }));
	return { bpm, stepsPerBeat, len, once: true, tracks: [{ clips: [{ len, notes: out }] }] };
}
