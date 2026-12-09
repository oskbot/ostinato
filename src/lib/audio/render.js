/*
  Save as audio: what plays, rendered offline into a WAV file, through the same instruments
  (band/sounds.js: the GM voices and the kit) and the same effects as the keys (fx-bus: the
  reverb, as it's set now), into the same main gain and limiter as <piano-audio>.

  renderAudio({ bpm, tracks, lengthTicks, tail }) -> Promise<AudioBuffer>
    the same tracks Save as MIDI writes (save-midi.js: { program, drums, notes: [{ tick, dur, midi, vel }] }
    at PPQ ticks a beat on bpm), so the audio and the MIDI are the same music; one pass of
    lengthTicks, then tail seconds for the reverb to ring out.
  wav(buffer) -> Uint8Array: 16-bit PCM, the buffer's channels and rate (pure, tested)
*/
import { engine } from "../band/sounds.js";
import { createFxBus } from "./fx-bus.js";
import { listDevices } from "./devices.js";
import { deviceState } from "../store/devices.js";
import { PPQ } from "../music/midi-file.js";

export const RATE = 44100;

export async function renderAudio({ bpm = 120, tracks = [], lengthTicks = 0, tail = 2 }) {
	const sec = (ticks) => (ticks / PPQ) * (60 / bpm);
	const last = Math.max(lengthTicks, ...tracks.flatMap((t) => t.notes.map((n) => n.tick + n.dur)));
	const lead = 0.05; // a breath before the first note, as the transport leaves
	const length = Math.ceil((lead + sec(last) + tail) * RATE);
	const ctx = new OfflineAudioContext(2, length, RATE);
	// the same chain as the keys: effects -> main gain -> a gentle limiter
	const limiter = ctx.createDynamicsCompressor();
	limiter.threshold.value = -8;
	limiter.knee.value = 6;
	limiter.ratio.value = 6;
	limiter.attack.value = 0.003;
	limiter.release.value = 0.15;
	limiter.connect(ctx.destination);
	const main = ctx.createGain();
	main.gain.value = 0.3;
	main.connect(limiter);
	let fx = null;
	try {
		fx = createFxBus(ctx, main, listDevices("audio-fx"), deviceState);
	} catch (e) {}
	const sound = engine(ctx, fx?.input || main);
	for (const t of tracks) {
		if (t.muted) continue;
		for (const n of t.notes) {
			const at = lead + sec(n.tick);
			const level = (n.vel ?? 100) / 127;
			if (t.drums) sound.drum(n.midi, at, level);
			else sound.note(t.program ?? 0, n.midi, at, Math.max(0.05, sec(n.dur) * 0.97), level);
		}
	}
	return ctx.startRendering();
}

/* AudioBuffer (or { numberOfChannels, sampleRate, length, getChannelData }) -> WAV bytes, 16-bit PCM */
export function wav(buffer) {
	const ch = buffer.numberOfChannels, rate = buffer.sampleRate, n = buffer.length;
	const data = Array.from({ length: ch }, (_, c) => buffer.getChannelData(c));
	const bytes = new Uint8Array(44 + n * ch * 2);
	const v = new DataView(bytes.buffer);
	const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
	str(0, "RIFF");
	v.setUint32(4, 36 + n * ch * 2, true);
	str(8, "WAVE");
	str(12, "fmt ");
	v.setUint32(16, 16, true);
	v.setUint16(20, 1, true); // PCM
	v.setUint16(22, ch, true);
	v.setUint32(24, rate, true);
	v.setUint32(28, rate * ch * 2, true);
	v.setUint16(32, ch * 2, true);
	v.setUint16(34, 16, true);
	str(36, "data");
	v.setUint32(40, n * ch * 2, true);
	let o = 44;
	for (let i = 0; i < n; i++)
		for (let c = 0; c < ch; c++) {
			const s = Math.max(-1, Math.min(1, data[c][i]));
			v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
			o += 2;
		}
	return bytes;
}
