import test from "ava";
import { listen, hear, check, gateOpen, ALONE_MS } from "../src/lib/ui/quest-match.js";

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const n = (midi) => ({ midi, name: NAMES[midi % 12] });
const name = (v) => ({ kind: "name", value: v });
const key = (v) => ({ kind: "midi", value: v });

/* play [[midi, at, upAt?], ...] into a quest; true once it's done */
const play = (q, notes) => {
	const hands = listen();
	let progress = {};
	const events = notes.flatMap(([m, at, up]) => [["noteon", m, at], ...(up != null ? [["noteoff", m, up]] : [])]).sort((a, b) => a[2] - b[2]);
	for (const [type, m, at] of events) {
		hear(hands, type, n(m), at);
		if (type !== "noteon") continue;
		const r = check(q, progress, n(m), hands, at);
		progress = r.progress;
		if (r.done) return true;
	}
	return false;
};
// one key at a time, each let go before the next
const tap = (midis, gap = 600) => midis.map((m, i) => [m, i * gap, i * gap + 200]);

test("a lone key finds its note", (t) => {
	t.true(play({ type: "pressNoteName", name: "C" }, tap([62, 60])));
	t.true(play({ type: "pressNote", midi: 60 }, tap([60])));
});
test("a key in the middle of other playing doesn't", (t) => {
	// a run up the keys, fast
	t.false(play({ type: "pressNoteName", name: "C" }, tap([57, 59, 60, 62], 150)));
	// C while E is still held
	t.false(play({ type: "pressNote", midi: 60 }, [[64, 0], [60, 800]]));
	// the same C after a pause, alone: yes
	t.true(play({ type: "pressNoteName", name: "C" }, tap([57, 59, 60, 62], 150).concat([[60, 300 + 150 * 4 + ALONE_MS, 2000]])));
});
test("a sequence starts over on a wrong note", (t) => {
	const q = { type: "sequence", tokens: [key(60), key(72)] };
	t.true(play(q, tap([60, 72])));
	t.false(play(q, tap([60, 64, 72])));
	t.true(play(q, tap([60, 64, 60, 72])));
	// striking the right note again is not a mistake
	t.true(play(q, tap([60, 60, 72])));
	const abc = { type: "sequence", tokens: [name("C"), name("D"), name("E")] };
	t.true(play(abc, tap([60, 62, 64])));
	t.false(play(abc, tap([60, 62, 67, 64])));
	t.true(play(abc, tap([60, 62, 60, 62, 64])));
	// played on purpose, quickly: yes; the same notes in the middle of a run: no
	t.true(play(abc, tap([60, 62, 64], 150)));
	t.false(play(abc, tap([57, 59, 60, 62, 64], 150)));
});
test("a chord counts when it's those notes and no others", (t) => {
	const am = { type: "chord", tokens: [name("A"), name("C"), name("E")], windowMs: 1200 };
	// held together
	t.true(play(am, [[57, 0], [60, 20], [64, 40]]));
	// clicked one after the other, within the window (a mouse can't hold three)
	t.true(play(am, tap([57, 60, 64], 300)));
	// a doubled note of the chord is fine
	t.true(play(am, [[45, 0], [57, 10], [60, 20], [64, 30]]));
	// an extra note in the middle of it: no
	t.false(play(am, [[57, 0], [60, 20], [62, 30], [64, 40]]));
	// the notes of A minor scattered through a run: no
	t.false(play(am, tap([57, 59, 60, 62, 64, 65], 150)));
	// the wrong note let go, the window gone, play it again: yes
	t.true(play(am, [[57, 0, 100], [62, 50, 100], [60, 80, 100], [64, 90, 100], [57, 2000], [60, 2010], [64, 2020]]));
	// moving from A minor to F by keeping A and C held
	const f = { type: "chord", tokens: [name("F"), name("A"), name("C")], windowMs: 1200 };
	t.true(play(f, [[57, 0], [60, 0], [64, 0, 1500], [65, 2000]]));
	t.true(play(f, [[57, 0], [60, 0], [64, 0, 600], [65, 1000]]));
	// holding a wrong note with it: no
	t.false(play(f, [[57, 0], [60, 0], [64, 0], [65, 400]]));
});
test("any key is any key", (t) => {
	t.true(play({ type: "pressAnyNote" }, tap([61])));
});

test("a flat-spelled target is matched by pitch, not spelling", (t) => {
	// the keys and the midi they sound; the quest is written the flat way
	const keys = { Db: 61, Eb: 63, Gb: 66, Ab: 68, Bb: 70 };
	for (const [flat, midi] of Object.entries(keys)) {
		t.true(play({ type: "pressNoteName", name: flat }, tap([midi])), `${flat} (press)`);
		const seq = { type: "sequence", tokens: [name(flat), name("C")] };
		t.true(play(seq, tap([midi, 60])), `${flat} then C (sequence)`);
		const chord = { type: "chord", tokens: [name("C"), name(flat)], windowMs: 1200 };
		t.true(play(chord, [[60, 0], [midi, 20]]), `C + ${flat} (chord)`);
	}
});

test("the parser's other enharmonic spellings still find their key", (t) => {
	// Cb = B, Fb = E, E# = F, B# = C
	t.true(play({ type: "pressNoteName", name: "Cb" }, tap([59])));
	t.true(play({ type: "pressNoteName", name: "Fb" }, tap([64])));
	t.true(play({ type: "pressNoteName", name: "E#" }, tap([65])));
	t.true(play({ type: "pressNoteName", name: "B#" }, tap([60])));
});

test("a quest waiting on a knob counts only once it's turned that far", (t) => {
	const at = (v) => (device, param) => (device === "reverb" && param === "amount" ? v : undefined);
	t.true(gateOpen({ type: "chord" }, at(0)));
	t.false(gateOpen({ param: "reverb.amount", min: 100 }, at(24)));
	t.true(gateOpen({ param: "reverb.amount", min: 100 }, at(127)));
	t.true(gateOpen({ param: "reverb.amount", max: 10 }, at(0)));
	t.false(gateOpen({ param: "reverb.amount", max: 10 }, at(24)));
	t.false(gateOpen({ param: "delay.time", min: 1 }, at(127)));
});

test("a flat target does not light up on the wrong key", (t) => {
	t.false(play({ type: "pressNoteName", name: "Db" }, tap([60])));
	t.false(play({ type: "pressNoteName", name: "Db" }, tap([62])));
});

test("a studio quest is read from its element: what it waits for, a kit, how many tracks", async (t) => {
	const { QuestItem } = await import("../src/lib/ui/quest-list.js").catch(() => ({}));
	if (!QuestItem) return t.pass("quest-list needs a DOM to import");
	const el = { getAttribute: (n) => ({ type: "studio", do: "share save-midi", "quest-id": "keep", tracks: "3" })[n] ?? null, hasAttribute: (n) => n === "drums", textContent: "Keep it" };
	const q = QuestItem.read(el);
	t.is(q.do, "share save-midi");
	t.true(q.drums);
	t.is(q.tracks, 3);
});
