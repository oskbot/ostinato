import test from "ava";
import { tuneDoc, tuneGrid } from "../src/lib/store/mine.js";
import { effective, loopOf } from "../src/lib/store/recordings.js";

test("a kept tune is a project the Sketchpad opens: track 1's loop, its edited grid in use", (t) => {
	const doc = tuneDoc({ title: "My rest", bpm: 80, beats: 4, notes: [0, 4, 12].map((step) => ({ midi: 60, step })), at: "2026-12-13T10:00:00.000Z", id: "x1" });
	t.is(doc.source, "lesson");
	const loop = loopOf(doc);
	t.is(loop.id, "x1");
	const e = effective(loop);
	t.is(e.play, "grid");
	t.deepEqual(e.grid, { bpm: 80, beats: 4, steps: 16, bars: 1, notes: [0, 4, 12].map((step) => ({ midi: 60, step, len: 3, vel: 100 })) });
	t.false(e.drums);
});

test("the grid is one bar of sixteenths, the rest a gap in it", (t) => {
	const g = tuneGrid({ bpm: 90, notes: [{ midi: 62, step: 4, len: 2 }] });
	t.is(g.steps, 16);
	t.is(g.bars, 1);
	t.deepEqual(g.notes, [{ midi: 62, step: 4, len: 2, vel: 100 }]);
});
