import test from "ava";
import { transposeMidi } from "../src/lib/piano/midi-transpose.js";

test("shifts melodic note on and note off up and down", (t) => {
	const held = new Map();
	const on = transposeMidi(new Uint8Array([0x90, 60, 100]), 2, held, "kb1");
	t.deepEqual([...on], [0x90, 62, 100]);
	const off = transposeMidi(new Uint8Array([0x80, 60, 0]), 2, held, "kb1");
	t.deepEqual([...off], [0x80, 62, 0]);
	t.is(held.size, 0);

	const down = transposeMidi(new Uint8Array([0x92, 60, 90]), -5, held, "kb1");
	t.deepEqual([...down], [0x92, 55, 90]);
	const downOff = transposeMidi(new Uint8Array([0x92, 60, 0]), -5, held, "kb1");
	t.deepEqual([...downOff], [0x92, 55, 0]);
});

test("note off matches original shifted pitch when transpose changes mid-hold", (t) => {
	const held = new Map();
	const on = transposeMidi(new Uint8Array([0x90, 60, 100]), 4, held, "kb1");
	t.deepEqual([...on], [0x90, 64, 100]);
	// user resets transpose to 0 while holding the key
	const off = transposeMidi(new Uint8Array([0x80, 60, 0]), 0, held, "kb1");
	t.deepEqual([...off], [0x80, 64, 0]);
	t.is(held.size, 0);
});

test("leaves channel 10 (index 9) drums unshifted", (t) => {
	const held = new Map();
	const kick = new Uint8Array([0x99, 36, 110]);
	t.is(transposeMidi(kick, 5, held, "kb1"), kick);
	const kickOff = new Uint8Array([0x89, 36, 0]);
	t.is(transposeMidi(kickOff, 5, held, "kb1"), kickOff);
});

test("drops notes shifted outside MIDI 0..127 and passes CC/bend through", (t) => {
	const held = new Map();
	t.is(transposeMidi(new Uint8Array([0x90, 125, 100]), 5, held, "kb1"), null);
	t.is(transposeMidi(new Uint8Array([0x90, 2, 100]), -5, held, "kb1"), null);

	const sustain = new Uint8Array([0xb0, 64, 127]);
	t.is(transposeMidi(sustain, 7, held, "kb1"), sustain);
	const bend = new Uint8Array([0xe0, 0, 64]);
	t.is(transposeMidi(bend, 7, held, "kb1"), bend);
});

test("shifts poly aftertouch to match the held note", (t) => {
	const held = new Map();
	transposeMidi(new Uint8Array([0x90, 60, 100]), 3, held, "kb1");
	const pat = transposeMidi(new Uint8Array([0xa0, 60, 80]), 0, held, "kb1");
	t.deepEqual([...pat], [0xa0, 63, 80]);
});
