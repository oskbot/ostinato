/*
  One export: what Save as MIDI and Save as audio write, made the same way for the Sketchpad and home's loop.

  exportSpec({ name, bpm, beats, tracks, pass }) -> { name, bpm, beats, tracks: [{ name, program, drums, notes: [{ tick, dur, midi, vel }] }], lengthTicks }
    tracks  [{ name, program, drums, grid: { steps, beats, notes: [{ step, len, midi, vel }] } }]  on its grid (steps become ticks)
            [{ name, program, drums, free: { notes: [{ at, dur, midi, vel }] } }]                     at its real ms, on bpm (not the tempo it plays at)
    pass    one pass, for the audio's length: { ms } or { steps, grid: { steps, beats }, round }
  Pure: the callers gather what they have and ask; writeMidi and render.js take it from here.
*/
import { PPQ, ticks } from "./midi-file.js";

const perStep = (g) => PPQ / (g.steps / g.beats);

export function exportSpec({ name, bpm, beats, tracks, pass }) {
	const notes = (t) =>
		t.free
			? t.free.notes.map((n) => ({ tick: ticks(n.at, bpm), dur: Math.max(1, ticks(n.dur, bpm)), midi: n.midi, vel: n.vel ?? 100 }))
			: t.grid.notes.map((n) => ({ tick: Math.round(n.step * perStep(t.grid)), dur: Math.max(1, Math.round(n.len * perStep(t.grid))), midi: n.midi, vel: n.vel ?? 100 }));
	const whole = pass.ms != null ? ticks(pass.ms, bpm) : pass.steps * perStep(pass.grid);
	return {
		name,
		bpm,
		beats,
		tracks: tracks.map((t) => ({ name: t.name, program: t.program ?? 0, drums: !!t.drums, notes: notes(t) })),
		lengthTicks: pass.round ? Math.round(whole) : whole,
	};
}
