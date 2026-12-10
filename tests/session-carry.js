import test from "ava";
import { carry, carrying, stopCarried, stopsOnArrival, TAKES_CLOCK } from "../src/lib/audio/session.js";

/* landing 11: a carried loop goes on from page to page; these say when it stops */

const page = (tags) => ({ querySelector: (sel) => (sel.split(/\s*,\s*/).some((s) => tags.includes(s)) ? {} : null) });

test("a page with its own music takes the clock; reading pages, home, the Sketchpad and quests don't", (t) => {
	t.true(stopsOnArrival(page(["jam-band"])));
	t.true(stopsOnArrival(page(["beat-tap"])));
	for (const tags of [[], ["note-scratch"], ["sketch-pad"], ["quest-list", "key-map"], ["ear-quiz"], ["entry-card"]]) t.false(stopsOnArrival(page(tags)), tags.join());
	t.false(stopsOnArrival(null));
	t.is(TAKES_CLOCK, "jam-band, beat-tap");
});

test("stopCarried stops each carried loop once; one kept by the rule goes on", (t) => {
	let a = 0, b = 0;
	carry("scratch-loop", () => a++);
	carry("other", () => b++);
	stopCarried((owner) => owner === "scratch-loop"); // the transport still runs scratch-loop
	t.is(a, 0);
	t.is(b, 1);
	t.true(carrying("scratch-loop"));
	t.false(carrying("other"));
	stopCarried();
	stopCarried();
	t.is(a, 1);
	t.false(carrying("scratch-loop"));
});
