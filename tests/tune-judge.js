import test from "ava";
import { tuneJudge } from "../src/lib/ui/jam-judge.js";

const PLAN = [true, true, false, true]; // C C _ C

test("the tune, on time: every note ok, the rest left silent", (t) => {
	t.false(tuneJudge(PLAN, [0, 1.02]).passed, "beat 4 had no tap");
	const ok = tuneJudge(PLAN, [0, 1.02, 2.97]);
	t.true(ok.passed);
	t.deepEqual(ok.beats.map((b) => b.state), ["ok", "ok", "hush", "ok"]);
	t.is(ok.wrong, -1);
});

test("any constant delay up to 0.3 of a beat is no mistake", (t) => {
	for (const lag of [0, 0.12, 0.25, 0.3, -0.2]) {
		const r = tuneJudge(PLAN, [0, 1, 3].map((b) => b + lag + (b % 2 ? 0.04 : -0.03)));
		t.true(r.passed, `lag ${lag}`);
		t.true(Math.abs(r.offset - lag) < 0.05);
	}
});

test("a late delay does not push the last note out of the bar", (t) => {
	t.true(tuneJudge(PLAN, [0.3, 1.3, 3.3]).passed);
});

test("a tap in the rest fills it, and says which beat to go back to", (t) => {
	const r = tuneJudge(PLAN, [0, 1, 2, 3]);
	t.false(r.passed);
	t.is(r.beats[2].state, "filled");
	t.is(r.wrong, 2);
});

test("a missed note is missed, the count-in and after the end are left out", (t) => {
	const r = tuneJudge(PLAN, [-2, -1, 0, 3, 4.6]);
	t.is(r.beats[1].state, "missed");
	t.is(r.wrong, 1);
});

test("no taps at all is not a pass, even for an all-rest bar", (t) => {
	t.false(tuneJudge([false, false], []).passed);
	t.false(tuneJudge(PLAN, []).passed);
});
