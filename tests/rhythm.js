import test from "ava";
import { RHYTHMS, tuneNotes, tuneBar } from "../src/lib/music/rhythm.js";

test("every rhythm has an example that moves to any root, and a lesson that introduces it", (t) => {
	for (const r of RHYTHMS) {
		t.truthy(r.lesson?.path, r.id);
		t.is(tuneNotes(r.example, 0).length, r.example.degrees.length);
		t.deepEqual(tuneNotes(r.example, 5), tuneNotes(r.example, 0).map((m) => m + 5));
	}
});

test("a bar: a click on every beat, no note on a rest", (t) => {
	const bar = tuneBar({ notes: [67, 64, 60, 60], rests: [2], bpm: 90 });
	t.is(bar.tracks[0].clips[0].notes.length, 4);
	t.deepEqual(bar.tracks[1].clips[0].notes.map((n) => n.step), [0, 4, 12]);
	t.is(bar.len, 16);
	t.true(bar.once);
});
