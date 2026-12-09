import test from "ava";
import { tempoJudge } from "../src/lib/ui/jam-judge.js";

// a seeded wobble of up to ±j ms, so runs repeat
const jitter = (j, seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * j;
const taps = (n, at, j = 25) => {
	const w = jitter(j);
	return Array.from({ length: n }, (_, beat) => ({ beat, off: at(beat) + w() }));
};
const BEAT = 750; // 80 bpm

test("steady with jitter, even with a constant delay, is steady", (t) => {
	t.is(tempoJudge(taps(16, () => 0), BEAT).verdict, "steady");
	t.is(tempoJudge(taps(16, () => 90), BEAT).verdict, "steady", "a speaker delay is not dragging");
	t.is(tempoJudge(taps(16, () => -60), BEAT).verdict, "steady", "nor is early by the same every time rushing");
});

test("rushing: earlier and earlier, through jitter", (t) => {
	const r = tempoJudge(taps(16, (b) => -b * 12), BEAT);
	t.is(r.verdict, "rushing");
	t.true(r.drift < -150);
});

test("dragging: later and later, through jitter", (t) => {
	t.is(tempoJudge(taps(16, (b) => 40 + b * 12), BEAT).verdict, "dragging");
});

test("all over the place is loose, not a direction", (t) => {
	t.is(tempoJudge(taps(16, () => 0, 220), BEAT).verdict, "loose");
});

test("too few taps say nothing", (t) => {
	t.is(tempoJudge(taps(3, () => 0), BEAT).verdict, "few");
	t.is(tempoJudge([], BEAT).verdict, "few");
});

test("only the ones (beats 0, 4, 8 …): drift is over the run, not per tap", (t) => {
	const ones = Array.from({ length: 6 }, (_, i) => ({ beat: i * 4, off: -i * 40 }));
	t.is(tempoJudge(ones, BEAT).verdict, "rushing");
});
