/*
  The General MIDI sound set: 128 programs and the channel 10 drum kit,
  registered in the sound registry as "gm-0" … "gm-127" and "gm-drums".
*/
import { soundRegistry } from "../sound-registry.js";
import { GM_PROGRAMS, GM_DRUMS, GM_FAMILIES } from "./gm-names.js";
import { GM_PATCHES, GM_TRIM_DB } from "./gm-patches.js";
import { makeVoice, playBuffer } from "./gm-voice.js";
import { drumSample } from "./gm-dsp.js";

export const gmSoundId = (program) => "gm-" + program;
export const DRUMS_ID = "gm-drums";

/** a GM program's patch, with its id so caches can tell them apart */
export const patchOf = (program) => {
	const p = GM_PATCHES[program];
	return { ...p, id: gmSoundId(program), level: (p.level ?? 1) * Math.pow(10, (GM_TRIM_DB[program] || 0) / 20) };
};

const drumBuffers = new WeakMap();
/** the AudioBuffer of one drum, rendered the first time it's hit */
export function drumBuffer(ctx, key) {
	let kit = drumBuffers.get(ctx);
	if (!kit) drumBuffers.set(ctx, (kit = new Map()));
	if (!kit.has(key)) {
		const s = drumSample(ctx.sampleRate, key);
		if (!s) return null;
		const b = ctx.createBuffer(1, s.data.length, ctx.sampleRate);
		b.getChannelData(0).set(s.data);
		kit.set(key, { buffer: b, level: s.level });
	}
	return kit.get(key);
}

let registered = false;
export function registerGeneralMidi() {
	if (registered) return;
	registered = true;
	for (const p of GM_PROGRAMS) {
		const patch = patchOf(p.program);
		soundRegistry.register({
			id: gmSoundId(p.program),
			label: p.name,
			kind: "synth",
			gm: true,
			program: p.program,
			family: p.family,
			familyName: GM_FAMILIES[p.program >> 3].name,
			patch,
			createVoice({ ctx, mainGainNode, note, utils }) {
				return makeVoice(ctx, mainGainNode, patch, note, utils?.channel || {});
			},
		});
	}
	soundRegistry.register({
		id: DRUMS_ID,
		label: "Drum kit (channel 10)",
		kind: "synth",
		gm: true,
		drums: true,
		family: "drums",
		familyName: "Drums",
		keys: GM_DRUMS,
		createVoice({ ctx, mainGainNode, note }) {
			const hit = drumBuffer(ctx, note.midi);
			if (!hit) return null;
			return playBuffer(ctx, mainGainNode, hit.buffer, { gain: 0.45 * hit.level, velocity: note.velocity ?? 100 });
		},
	});
}
