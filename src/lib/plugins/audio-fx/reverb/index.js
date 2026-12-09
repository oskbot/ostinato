import { registerDevice } from "../../../audio/devices.js";
import { createReverbAudio } from "./audio.js";

export const REVERB = registerDevice({
	id: "reverb",
	role: "audio-fx",
	topology: "send",
	label: "fx_reverb",
	params: [
		{
			id: "amount",
			label: "fx_reverb",
			kind: "number",
			range: [0, 127],
			default: 24,
			unit: "%",
			midi: { cc: 91 },
		},
	],
	createAudio: createReverbAudio,
});
