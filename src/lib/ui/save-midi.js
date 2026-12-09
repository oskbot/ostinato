import { writeMidi, ticks, fileName, PPQ } from "../music/midi-file.js";

/*
  Save as MIDI, shared by home's ↻ popover and the Sketchpad's share.
  saveMidi(name, { bpm, beats, tracks }) downloads a type-1 .mid named after it.
  saveAudio(name, { bpm, tracks, lengthTicks }) renders the same tracks offline and downloads a .wav.
  fromGrid(clips, names): Sketchpad clips (steps) as tracks.
  fromLoop(loop, layers, bpm): a loop and its layers; free ones at their real times on bpm.
*/
export function saveMidi(name, spec) {
	const bytes = writeMidi({ name, ...spec });
	return download(bytes, fileName(name), "audio/midi");
}
/* Save as audio: the same tracks rendered offline (audio/render.js), a .wav named after it */
export async function saveAudio(name, spec) {
	const { renderAudio, wav } = await import("../audio/render.js");
	const buffer = await renderAudio(spec);
	return download(wav(buffer), fileName(name).replace(/\.mid$/, ".wav"), "audio/wav");
}
export function download(bytes, name, type) {
	const url = URL.createObjectURL(new Blob([bytes], { type }));
	const a = Object.assign(document.createElement("a"), { href: url, download: name });
	document.body.append(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 10000);
	return bytes;
}

const perStep = (c) => PPQ / (c.steps / c.beats);
export const fromGrid = (clips, names) =>
	clips.map((c, i) => ({
		name: names[i],
		program: c.program ?? 0,
		drums: !!c.drums,
		notes: c.notes.map((n) => ({ tick: Math.round(n.step * perStep(c)), dur: Math.max(1, Math.round(n.len * perStep(c))), midi: n.midi, vel: n.vel ?? 100 })),
	}));

export function fromLoop(loop, layers, bpm) {
	const part = (clip) =>
		loop.play === "free"
			? clip.free.notes.map((n) => ({ tick: ticks(n.at, bpm), dur: Math.max(1, ticks(n.dur, bpm)), midi: n.midi, vel: n.vel ?? 100 }))
			: clip.grid.notes.map((n) => ({ tick: Math.round(n.step * perStep(loop.grid)), dur: Math.max(1, Math.round(n.len * perStep(loop.grid))), midi: n.midi, vel: n.vel ?? 100 }));
	return [{ program: loop.program ?? 0, drums: !!loop.drums, notes: part(loop) }, ...layers.map((t) => ({ name: t.name, program: t.prog?.[0]?.[1] ?? 0, drums: !!t.clips[0].drums, notes: part(t.clips[0]) }))];
}
