import { soundRegistry } from "../sound-registry.js";
import { makeVoice } from "./gm-voice.js";
import { patchOf } from "./gm.js";

// "piano-synth", the dock's piano since the start, is now the General MIDI
// Acoustic Grand (program 0): three detuned strings per key with a struck
// spectrum, a hammer, brightness that follows how hard you play, a two-stage
// decay that is long in the bass and short up high, and undamped top strings.
const registerPianoSynth = () => {
	if (soundRegistry.has("piano-synth")) return;
	const patch = { ...patchOf(0), id: "piano-synth" };
	soundRegistry.register({
		id: "piano-synth",
		label: "Piano (synth)",
		kind: "synth",
		patch,
		createVoice({ ctx, mainGainNode, note, utils }) {
			return makeVoice(ctx, mainGainNode, patch, note, utils?.channel || {});
		},
	});
};

export { registerPianoSynth };
