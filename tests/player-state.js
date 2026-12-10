import test from "ava";
import { createTransport } from "../src/lib/audio/transport.js";
import { createPlayer } from "../src/lib/audio/player.js";
import { heard, anyLoop, dockStop, toggleBy } from "../src/lib/audio/player-state.js";

/* the four old events (loop:start / loop:stop from the dock, loop:on / loop:off from home's loop) and their three listeners
   (the layout's looping, the dock's stop, loop-toggle's owner), against player:state and the pure decisions the same listeners take:
   at every step they agree on what the header shows, what the dock's stop says, and which toggle is lit */

const old = () => {
	let looping = false, own = false, last = null, other = null, owner = null;
	const on = {
		start: (d) => ((looping = true), (own = true), (last = d), (owner = d.by ?? null)),
		stop: () => ((looping = false), (own = false), (owner = null)),
		homeOn: (d) => ((looping = true), (other = d.label || "")),
		homeOff: () => ((looping = false), (other = null)),
	};
	return {
		do: (a) =>
			a.act === "dock" ? on.start(a)
			: a.act === "stop" ? (own ? on.stop() : null)
			: a.act === "home" ? on.homeOn(a)
			: on.homeOff(),
		see: () => ({ looping, stop: !own && other == null ? null : own ? last?.label ?? "" : other, lit: owner }),
	};
};
const now = () => {
	let s = new Map();
	return {
		do: (a) =>
			a.act === "dock" ? (s = heard(s, { owner: "phrase", playing: true, looping: true, label: a.label, by: a.by }))
			: a.act === "stop" ? (s = heard(s, { owner: "phrase", playing: false }))
			: a.act === "home" ? (s = heard(s, { owner: "scratch-loop", playing: true, looping: true, label: a.label, project: "take:x" }))
			: (s = heard(s, { owner: "scratch-loop", playing: false })),
		see: () => ({ looping: anyLoop(s), stop: dockStop(s), lit: toggleBy(s) }),
	};
};
const A = {}, B = {};
const run = (t, steps) => {
	const a = old(), b = now();
	steps.forEach((s, i) => {
		a.do(s);
		b.do(s);
		t.deepEqual(b.see(), a.see(), `step ${i}: ${s.act}`);
	});
	return a.see();
};

test("a dock loop, taken over by another sound, stopped", (t) => {
	const end = run(t, [{ act: "dock", label: "C major", by: A }, { act: "dock", label: "A minor", by: B }, { act: "dock", label: undefined, by: A }, { act: "stop" }]);
	t.deepEqual(end, { looping: false, stop: null, lit: null });
});

test("home's loop: the stop names it, and goes with it", (t) => {
	const end = run(t, [{ act: "home", label: "10:46 AM" }, { act: "homeOff" }]);
	t.deepEqual(end, { looping: false, stop: null, lit: null });
});

test("home's loop lets go when the dock takes the clock (transport owner), then the dock's loop shows", (t) => {
	run(t, [{ act: "home", label: "10:46 AM" }, { act: "homeOff" }, { act: "dock", label: "C", by: A }, { act: "stop" }]);
});

test("a stop with nothing looping changes nothing", (t) => {
	run(t, [{ act: "stop" }, { act: "homeOff" }, { act: "stop" }]);
});

test("the player says it once: a dock loop, its takeover and its stop; home's loop through play", (t) => {
	let now_ = 10;
	const clock = { now: () => now_, perfNow: () => now_ * 1000, outputTimestamp: () => ({ contextTime: now_, performanceTime: now_ * 1000 }), outputLatency: () => 0, setInterval: () => 1, clearInterval() {} };
	const tr = createTransport({ clock });
	const said = [];
	const p = createPlayer({ transport: tr, chain: () => ({ sound: { note() {}, drum() {} }, open() {}, close() {} }), say: (d) => said.push(d) });
	p.phrase({ midi: [60, 64], gap: 0, loop: true, label: "C", by: A }, {});
	p.phrase({ midi: [62, 65], gap: 0, loop: true, label: "D", by: B }, {});
	p.stopPhrase();
	p.stopPhrase();
	p.phrase({ midi: [60], gap: 0 }, {}); // a lone note is no loop
	p.stopPhrase();
	t.deepEqual(said.map((d) => [d.owner, d.playing, d.label, d.by === A ? "A" : d.by === B ? "B" : null, d.project]), [
		["phrase", true, "C", "A", "notes:60.64"],
		["phrase", true, "D", "B", "notes:62.65"],
		["phrase", false, "D", "B", "notes:62.65"],
	]);
	said.length = 0;
	const stop = p.play({ bpm: 90, beats: 4, stepsPerBeat: 4, len: 16, tracks: [] }, { owner: "scratch-loop", state: { label: "10:46 AM", project: "take:abc" } });
	p.play({ bpm: 90, beats: 4, stepsPerBeat: 4, len: 16, tracks: [] }, { owner: "sketch" }); // no state: not a loop that shows
	stop();
	stop();
	t.deepEqual(said.map((d) => [d.owner, d.playing, d.looping, d.label, d.project]), [
		["scratch-loop", true, true, "10:46 AM", "take:abc"],
		["scratch-loop", false, true, "10:46 AM", "take:abc"],
	]);
});
