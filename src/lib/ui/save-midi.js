import { writeMidi, fileName } from "../music/midi-file.js";

/*
  Save as MIDI, shared by home's ↻ popover and the Sketchpad's share.
  saveMidi(name, { bpm, beats, tracks }) downloads a type-1 .mid named after it.
  saveAudio(name, { bpm, tracks, lengthTicks }) renders the same tracks offline and downloads a .wav.
  (what they write is made by music/export.js)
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
