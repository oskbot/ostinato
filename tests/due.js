import test from "ava";
import { daysLeft } from "../src/lib/store/progress.js";

test("a step that waits a day: tomorrow on the day the other was done, due the day after", (t) => {
	const done = new Date(2026, 11, 13, 20, 0).toISOString();
	t.is(daysLeft(done, 1, new Date(2026, 11, 13, 23, 59)), 1);
	t.is(daysLeft(done, 1, new Date(2026, 11, 14, 0, 1)), 0);
	t.is(daysLeft(done, 2, new Date(2026, 11, 14, 9, 0)), 1);
	t.is(daysLeft(null, 1), 0, "nothing to wait on: not waiting");
});
