import test from "ava";

// a browser's storage and window, enough for the stores
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.window = new EventTarget();
const fav = await import("../src/lib/store/favourites.js");
const { history } = await import("../src/lib/store/collection.js");
const KEY = "org.internet4000.ostinato.favourites";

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
test.serial("a library entry keeps its notes and what else it's given", (t) => {
	fav.add("scale:blues", { notes: [57, 60, 62], root: "A" });
	const [s] = fav.list();
	t.like(s, { id: "scale:blues", kind: "scale", ref: "blues", root: "A", notes: [57, 60, 62] });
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
