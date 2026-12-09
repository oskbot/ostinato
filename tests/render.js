import test from "ava";
import { wav } from "../src/lib/audio/render.js";

test("a WAV is 16-bit PCM with the buffer's channels, rate and samples, clipped at full scale", (t) => {
	const L = new Float32Array([0, 0.5, -0.5, 1.5]);
	const R = new Float32Array([0, -1, 1, -2]);
	const bytes = wav({ numberOfChannels: 2, sampleRate: 44100, length: 4, getChannelData: (c) => (c ? R : L) });
	const v = new DataView(bytes.buffer);
	const str = (o) => String.fromCharCode(...bytes.slice(o, o + 4));
	t.is(str(0), "RIFF");
	t.is(str(8), "WAVE");
	t.is(str(36), "data");
	t.is(v.getUint16(20, true), 1);
	t.is(v.getUint16(22, true), 2);
	t.is(v.getUint32(24, true), 44100);
	t.is(v.getUint16(34, true), 16);
	t.is(v.getUint32(40, true), 16);
	t.is(bytes.length, 44 + 16);
	// interleaved L R, each frame: 0 0 | 0.5 -1 | -0.5 1 | 1(clipped) -1(clipped)
	t.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((i) => v.getInt16(44 + i * 2, true)), [0, 0, 16383, -32768, -16384, 32767, 32767, -32768]);
});
