import test from "ava";

// a browser's storage and window, enough for the stores
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.window = new EventTarget();
const fav = await import("../src/lib/store/favourites.js");
const { history } = await import("../src/lib/store/found.js");
const KEY = "ostinato:favourites";

test.beforeEach(() => mem.clear());
test.serial("notes you play are kept as played, each set once", (t) => {
	t.is(fav.idOf([60, 55, 52, 60]), "notes:52,55,60");
	fav.add(fav.idOf([64, 60, 67]));
	fav.add(fav.idOf([60, 64, 67]));
	t.deepEqual(Object.keys(fav.read()), ["notes:60,64,67"]);
	t.deepEqual(fav.read()["notes:60,64,67"].notes, [60, 64, 67]);
	t.true(fav.has("notes:60,64,67"));
	t.false(fav.has("notes:52,55,60"));
});
test.serial("a library entry keeps its root, and takes its notes from the library", (t) => {
	fav.add("scale:blues", { notes: [57, 60, 62], root: "A" });
	const [s] = fav.list();
	t.like(s, { id: "scale:blues", kind: "scale", ref: "blues", root: "A", notes: [69, 72, 74, 75, 76, 79, 81] });
});
test.serial("list is newest first; remove forgets one", (t) => {
	fav.add("chord:Am", { notes: [57, 60, 64], at: "2026-01-01T10:00:00.000Z" });
	fav.add("notes:52,55,60", { at: "2026-03-01T10:00:00.000Z" });
	fav.add("interval:minor-3rd", { notes: [60, 63], at: "2026-02-01T10:00:00.000Z" });
	t.deepEqual(fav.list().map((x) => x.id), ["notes:52,55,60", "interval:minor-3rd", "chord:Am"]);
	fav.remove("interval:minor-3rd");
	t.deepEqual(fav.list().map((x) => x.id), ["notes:52,55,60", "chord:Am"]);
	fav.remove("nothing:here");
	t.is(fav.list().length, 2);
});
test.serial("every change fires ostinato:favourites, and subscribe hears it", (t) => {
	const seen = [];
	const stop = fav.subscribe((s) => seen.push(Object.keys(s).length));
	fav.add("chord:C", { notes: [60, 64, 67] });
	fav.remove("chord:C");
	stop();
	fav.add("chord:G", { notes: [55, 59, 62] });
	t.deepEqual(seen, [0, 1, 0]);
	t.truthy(mem.get(KEY));
});
test.serial("broken storage reads as nothing kept", (t) => {
	mem.set(KEY, "{oops");
	t.deepEqual(fav.read(), {});
	mem.set(KEY, "[1,2]");
	t.deepEqual(fav.list(), []);
});
test.serial("what you found, by day, newest first", (t) => {
	const at = (y, m, d, h) => new Date(y, m - 1, d, h).toISOString();
	const days = history({ "chord:Am": at(2026, 12, 1, 9), "interval:minor-3rd": at(2026, 12, 3, 8), "scale:blues": at(2026, 12, 3, 20), "chord:C": "junk" });
	t.deepEqual(days.map((d) => d.day), ["2026-12-03", "2026-12-01"]);
	t.deepEqual(days[0].items.map((x) => `${x.kind}:${x.id}`), ["scale:blues", "interval:minor-3rd"]);
	t.deepEqual(history({}), []);
});

test.serial("a kept voicing is played in any octave, its bass lowest", async (t) => {
	const { listen, hear, named, playedVoicing } = await import("../src/lib/ui/quest-match.js");
	const play = (notes, at = 0) => {
		const hands = listen();
		notes.forEach((m) => hear(hands, "noteon", named(m), at));
		return hands;
	};
	const kept = [52, 55, 60]; // C/E: E G C
	t.true(playedVoicing(kept, play([52, 55, 60]), 10));
	t.true(playedVoicing(kept, play([64, 67, 72]), 10), "an octave up");
	t.true(playedVoicing(kept, play([40, 55, 60, 67].slice(0, 3)), 10), "spread out, E still lowest");
	t.false(playedVoicing(kept, play([48, 52, 55]), 10), "C lowest is another inversion");
	t.false(playedVoicing(kept, play([52, 55, 60, 62]), 10), "a note too many");
	t.false(playedVoicing(kept, play([52, 55]), 10), "not all of it");
	t.true(playedVoicing([60, 63], play([72, 75]), 10), "two notes work the same");
	t.true(playedVoicing([60, 61, 66], play([60, 61, 66]), 10), "and notes with no name");
});
test.serial("a favourite is named, inversions too", async (t) => {
	const { describe } = await import("../src/lib/favourite.js");
	const f = describe({ id: "notes:52,55,60", kind: "notes", ref: "52,55,60", notes: [52, 55, 60] });
	t.is(f.title, "C/E");
	t.is(f.label, "C/E, C major, first inversion");
	t.is(f.href, "/library/chords/C");
	t.is(describe({ id: "notes:60,61,66", kind: "notes", notes: [60, 61, 66] }).sub, "no name yet");
});
test.serial("+ Sketch adds a bar after the stored sketch's last note, until it's full", async (t) => {
	const { appendToSketch, sketchNotes } = await import("../src/lib/favourite.js");
	const { decode, MAX_BARS } = await import("../src/lib/music/clip.js");
	let text = appendToSketch(null, sketchNotes({ notes: [52, 55, 60] }));
	t.deepEqual(decode(text)[0].notes.map((n) => [n.midi, n.step, n.len]), [[52, 0, 16], [55, 0, 16], [60, 0, 16]]);
	text = appendToSketch("1/90/4.4/2/p0/0-4-60/6-2-62", sketchNotes({ notes: [57, 60], gap: 500 }));
	const c = decode(text)[0];
	t.is(c.bars, 2);
	t.deepEqual(c.notes.slice(-2).map((n) => [n.midi, n.step]), [[57, 16], [60, 18]], "in a new bar after the last note");
	for (let next; (next = appendToSketch(text, sketchNotes({ notes: [60] }))); ) text = next;
	t.is(decode(text)[0].bars, MAX_BARS, "it fills up to the last bar, then says no (null)");
});
