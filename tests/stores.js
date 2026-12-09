import test from "ava";

// every store, from a real profile as the app kept it before the documents (jamal-chords, December 2026)
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), clear: () => mem.clear() };
globalThis.window = new EventTarget();
globalThis.document = Object.assign(new EventTarget(), { documentElement: { dataset: {}, lang: "en" } });
const NS = "org.internet4000.ostinato.";
const OLD = {
	[NS + "progress"]: '{"steps":{"ex/intro/001-make-a-sound":{"done":"2026-11-01T10:00:00.000Z"},"ex/practice/004-triad-shape":{"done":"2026-11-20T10:00:00.000Z"}},"last":"ex/practice/005-four-chord-loop"}',
	[NS + "collection"]: '{"chord:Am":"2026-11-03T18:00:00.000Z","interval:minor-3rd":"2026-11-04T09:00:00.000Z","scale:blues":"2026-11-20T21:00:00.000Z"}',
	[NS + "favourites"]: '{"notes:52,55,60":{"notes":[52,55,60],"at":"2026-11-05T10:00:00.000Z"},"chord:Am":{"notes":[57,60,64],"at":"2026-11-06T10:00:00.000Z"},"scale:blues":{"notes":[69,72,74,75,76,79,81],"root":"A","at":"2026-11-07T10:00:00.000Z"},"chord:gone":{"notes":[60,61],"at":"2026-11-08T10:00:00.000Z"}}',
	[NS + "sound"]: "fm-epiano",
	[NS + "midi"]: '{"input":"Arturia KeyStep","output":"IAC Bus 1"}',
	"ostinato:lang": "de",
	"ostinato:names": "solfege",
	"ostinato:hints": "off",
	"ostinato:speed": "1.5",
	"ostinato:instrument": "midi",
	"ostinato:quiet": "on",
	"ostinato:ai": '{"key":"sk-or-test","model":"google/gemma-4-31b-it:free","speak":true}',
	"ostinato:sketch": "1/90/4.4/4/p0/0-16-57.60.64",
};
const doc = (k) => JSON.parse(mem.get(k));
const untouched = (t) => Object.entries(OLD).forEach(([k, v]) => t.is(mem.get(k), v, k));
test.beforeEach(() => (mem.clear(), Object.entries(OLD).forEach(([k, v]) => mem.set(k, v))));

test.serial("settings: language, names, hints, speed and sound, from five old keys", async (t) => {
	const { settings } = await import("../src/lib/store/settings.js");
	const { chosen } = await import("../src/lib/store/lang.js");
	const { names } = await import("../src/lib/store/names.js");
	const { hintsOn } = await import("../src/lib/store/hints.js");
	t.like(settings(), { $type: NS + "settings", v: 1, lang: "de", names: "solfege", hints: false, speed: 1.5, sound: "fm-epiano" });
	t.like(doc("ostinato:settings"), { $type: NS + "settings", v: 1, lang: "de" });
	t.is(chosen(), "de");
	t.is(names(), "solfege");
	t.false(hintsOn());
	untouched(t);
});
test.serial("settings with nothing kept: auto, hints on, speed 1", async (t) => {
	mem.clear();
	const { settings } = await import("../src/lib/store/settings.js");
	t.like(settings(), { lang: "auto", names: "auto", hints: true, speed: 1, sound: null });
});
test.serial("device: what you play on, the MIDI ports and silent keys stay apart", async (t) => {
	const { device } = await import("../src/lib/store/device.js");
	const { input } = await import("../src/lib/store/input.js");
	t.like(device(), { $type: NS + "device", v: 1, input: "midi", midiIn: "Arturia KeyStep", midiOut: "IAC Bus 1", quiet: true });
	t.is(input(), "midi");
	const { settings } = await import("../src/lib/store/settings.js");
	t.false(["input", "midiIn", "midiOut", "quiet", "key"].some((k) => k in settings()));
	untouched(t);
});
test.serial("ai: the same key, gaining $type and v when next saved", async (t) => {
	const { aiSettings, setAi } = await import("../src/lib/store/ai.js");
	t.like(aiSettings(), { key: "sk-or-test", speak: true });
	setAi({ speak: false });
	t.like(doc("ostinato:ai"), { $type: NS + "ai", v: 1, key: "sk-or-test", speak: false });
});
test.serial("progress: steps done as doneAt, handed out as done", async (t) => {
	const p = await import("../src/lib/store/progress.js");
	t.deepEqual(p.read(), { steps: { "ex/intro/001-make-a-sound": { done: "2026-11-01T10:00:00.000Z" }, "ex/practice/004-triad-shape": { done: "2026-11-20T10:00:00.000Z" } }, last: "ex/practice/004-triad-shape" }, "a step that moved (MOVED) reads as the one that took its place");
	t.like(doc("ostinato:progress"), { $type: NS + "progress", v: 1, last: "ex/practice/005-four-chord-loop", steps: { "ex/intro/001-make-a-sound": { doneAt: "2026-11-01T10:00:00.000Z" } } });
	p.markDone("ex/intro/002-twos-and-threes");
	t.truthy(doc("ostinato:progress").steps["ex/intro/002-twos-and-threes"].doneAt);
	t.true(p.isDone("ex/intro/002-twos-and-threes"));
	untouched(t);
});
test.serial("found: renamed from collection, one item each", async (t) => {
	const f = await import("../src/lib/store/found.js");
	t.deepEqual(f.read(), JSON.parse(OLD[NS + "collection"]));
	t.deepEqual(doc("ostinato:found").items["scale:blues"], { kind: "scale", ref: "blues", foundAt: "2026-11-20T21:00:00.000Z" });
	t.true(f.has("interval", "minor-3rd"));
	untouched(t);
});
test.serial("favourites: a played voicing becomes a one-bar clip, a library entry a reference", async (t) => {
	const fav = await import("../src/lib/store/favourites.js");
	const shown = fav.read();
	const { items, ...d } = doc("ostinato:favourites");
	t.like(d, { $type: NS + "favourite", v: 1 });
	t.deepEqual(items["notes:52,55,60"], { kind: "clip", clip: { bpm: 90, beats: 4, steps: 16, bars: 1, program: 0, drums: false, notes: [52, 55, 60].map((midi) => ({ midi, step: 0, len: 16 })) }, createdAt: "2026-11-05T10:00:00.000Z" });
	t.deepEqual(items["chord:Am"], { kind: "chord", ref: "Am", createdAt: "2026-11-06T10:00:00.000Z" });
	t.deepEqual(items["scale:blues"], { kind: "scale", ref: "blues", root: "A", createdAt: "2026-11-07T10:00:00.000Z" });
	t.deepEqual(items["chord:gone"].notes, [60, 61], "an entry the library lost keeps its notes");
	// and the app reads exactly what it read before
	const before = JSON.parse(OLD[NS + "favourites"]);
	t.deepEqual(shown, before);
	untouched(t);
});
test.serial("migration runs once: documents already there win over old keys changed since", async (t) => {
	const { settings } = await import("../src/lib/store/settings.js");
	const p = await import("../src/lib/store/progress.js");
	const f = await import("../src/lib/store/found.js");
	const fav = await import("../src/lib/store/favourites.js");
	const { device } = await import("../src/lib/store/device.js");
	settings(), p.read(), f.read(), fav.read(), device();
	mem.set("ostinato:lang", "fr");
	mem.set("ostinato:instrument", "screen");
	mem.set(NS + "progress", '{"steps":{},"last":null}');
	mem.set(NS + "collection", "{}");
	mem.set(NS + "favourites", "{}");
	t.is(settings().lang, "de");
	t.is(device().input, "midi");
	t.is(p.read().last, "ex/practice/004-triad-shape");
	t.is(Object.keys(f.read()).length, 3);
	t.is(fav.list().length, 4);
});
test.serial("Start over: clears progress and found, nothing else; undo brings both back", async (t) => {
	const { settings } = await import("../src/lib/store/settings.js");
	const p = await import("../src/lib/store/progress.js");
	const f = await import("../src/lib/store/found.js");
	const fav = await import("../src/lib/store/favourites.js");
	const { device } = await import("../src/lib/store/device.js");
	const { aiSettings } = await import("../src/lib/store/ai.js");
	settings(), device(), aiSettings(); // materialize their documents, so a reset leaving them alone is checked against something
	const beforeProgress = p.read();
	const beforeFound = f.snapshot();
	const otherDocs = () => ["ostinato:settings", "ostinato:favourites", "ostinato:device", "ostinato:ai"].map((k) => mem.get(k));
	const before = otherDocs();
	p.reset();
	f.reset();
	t.deepEqual(doc("ostinato:progress"), { $type: NS + "progress", v: 1, steps: {}, last: null, updatedAt: doc("ostinato:progress").updatedAt });
	t.deepEqual(doc("ostinato:found").items, {});
	t.deepEqual(otherDocs(), before, "settings, favourites, device and AI untouched");
	p.restore(beforeProgress);
	f.restore(beforeFound);
	t.deepEqual(p.read(), beforeProgress);
	t.deepEqual(f.snapshot(), beforeFound);
	untouched(t);
});
