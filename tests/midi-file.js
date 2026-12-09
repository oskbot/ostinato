import test from "ava";
import { writeMidi, readMidi, ticks, fileName, PPQ } from "../src/lib/music/midi-file.js";

test("a type-1 file round-trips: name, tempo, meter, a track per track, its program and notes", (t) => {
	const tracks = [
		{ name: "Loop", program: 0, notes: [{ tick: 0, dur: 240, midi: 60, vel: 90 }, { tick: 250, dur: 100, midi: 64, vel: 100 }, { tick: 250, dur: 480, midi: 67, vel: 64 }] },
		{ name: "Layer 1", program: 33, notes: [{ tick: 120, dur: 60, midi: 48, vel: 110 }] },
	];
	const bytes = writeMidi({ name: "Scratch, 10:46 AM", bpm: 93.5, beats: 3, tracks });
	t.deepEqual([...bytes.slice(0, 4)].map((c) => String.fromCharCode(c)).join(""), "MThd");
	const m = readMidi(bytes);
	t.is(m.format, 1);
	t.is(m.ppq, PPQ);
	t.is(m.name, "Scratch, 10:46 AM");
	t.true(Math.abs(m.bpm - 93.5) < 0.01);
	t.is(m.beats, 3);
	t.is(m.tracks.length, 3);
	t.deepEqual(m.tracks.slice(1).map((x) => [x.name, x.program, x.ch]), [["Loop", 0, 0], ["Layer 1", 33, 1]]);
	t.deepEqual(m.tracks[1].notes.map(({ tick, dur, midi, vel }) => [tick, dur, midi, vel]), [[0, 240, 60, 90], [250, 100, 64, 100], [250, 480, 67, 64]]);
	t.deepEqual(m.tracks[2].notes.map(({ tick, dur, midi }) => [tick, dur, midi]), [[120, 60, 48]]);
});

test("free time is written at its real times on the tempo: ms to ticks and back within a tick", (t) => {
	const bpm = 90;
	for (const ms of [0, 333, 1234.5, 3000]) t.true(Math.abs((ticks(ms, bpm) / PPQ) * (60000 / bpm) - ms) <= 60000 / bpm / PPQ);
	t.is(fileName("Scratch, 10:46 AM"), "scratch-1046-am.mid");
	t.is(fileName(""), "scratch.mid");
});

test("running status and note-on velocity 0 are read as note offs", (t) => {
	// MThd type 0, 1 track, 96 ppq; MTrk: on 60 at 0, (running) on 60 vel 0 at 96, end
	const bytes = new Uint8Array([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, 0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 12, 0, 0x90, 60, 100, 0x60, 60, 0, 0, 0xff, 0x2f, 0, 0]);
	const m = readMidi(bytes);
	t.deepEqual(m.tracks[0].notes.map(({ tick, dur, midi }) => [tick, dur, midi]), [[0, 96, 60]]);
});
