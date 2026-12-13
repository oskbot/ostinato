import test from "ava";
import { quantise, timed, tidy } from "../src/lib/music/clip.js";
import { phraseOf, programAt } from "../src/lib/store/recordings.js";

test("timed is quantise's way back: a clip through ms and back is the same clip", (t) => {
	const clip = tidy({ bpm: 90, bars: 2, notes: [{ midi: 57, step: 0, len: 4 }, { midi: 60, step: 6, len: 2, vel: 70 }, { midi: 64, step: 16, len: 16 }] });
	const ms = timed(clip);
	t.deepEqual(ms[0], { midi: 57, on: 0, off: 4 * (60000 / 90 / 4), vel: 100 });
	t.deepEqual(tidy({ ...clip, notes: quantise(ms, clip) }).notes, clip.notes);
});

test("timed swings the off-beats", (t) => {
	const [, off] = timed({ bpm: 60, swing: 2 / 3, notes: [{ midi: 60, step: 0, len: 2 }, { midi: 62, step: 2, len: 2 }] });
	t.is(Math.round(off.on), 670);
});

test("a phrase starts after the last silence over 4 s; held notes end now", (t) => {
	const notes = [{ midi: 60, on: 0, off: 500 }, { midi: 62, on: 600, off: 900 }, { midi: 64, on: 5000, off: 5400 }, { midi: 65, on: 5500 }];
	t.deepEqual(phraseOf(notes, 6000).map((n) => [n.midi, n.off]), [[64, 5400], [65, 6000]]);
	t.is(phraseOf(notes.slice(0, 2), 1000).length, 2);
	t.deepEqual(phraseOf([], 0), []);
	// a long held note bridges the gap
	t.is(phraseOf([{ midi: 48, on: 0, off: 4800 }, { midi: 60, on: 5000, off: 5100 }], 6000).length, 2);
});

test("saved recordings: projects first by name, then scratches newest first; summary is length and notes", async (t) => {
	const { order, summary } = await import("../src/lib/store/recordings.js");
	const d = (id, startedAt, title = null) => ({ id, startedAt, title });
	const ids = order([d("a", "2026-12-01T10:00:00Z"), d("b", "2026-12-03T10:00:00Z"), d("c", "2026-11-01T10:00:00Z", "Waltz"), d("e", "2026-12-02T10:00:00Z", "Blues")]).map((x) => x.id);
	t.deepEqual(ids, ["e", "c", "b", "a"]);
	t.deepEqual(summary({ tracks: [{ notes: [{ on: 1000, off: 1500 }, { on: 2000 }, { on: 1200, off: 4000 }] }] }), { ms: 3000, n: 3 });
	t.deepEqual(summary({ tracks: [{ notes: [] }] }), { ms: 0, n: 0 });
});

test("the app's sounds are kept apart: counts and length are your own notes; no source reads as yours", async (t) => {
	const { summary, isOwn } = await import("../src/lib/store/recordings.js");
	const notes = [{ on: 0, off: 500, midi: 60, source: "app", label: "C major" }, { on: 1000, off: 1500, midi: 64 }, { on: 2000, off: 2600, midi: 67, source: "own" }, { on: 9000, off: 9900, midi: 72, source: "app" }];
	t.deepEqual(summary({ tracks: [{ notes }] }), { ms: 1600, n: 2 });
	t.deepEqual(notes.map(isOwn), [false, true, true, false]);
});

test("an edited loop keeps both versions: effective plays the chosen one", async (t) => {
	const { effective } = await import("../src/lib/store/recordings.js");
	const loop = { id: "a", play: "free", free: { len: 1000, notes: [{ at: 0, midi: 60 }] }, grid: { bpm: 90, beats: 4, steps: 16, bars: 1, notes: [{ step: 0, len: 1, midi: 60 }] } };
	t.is(effective(loop), loop);
	const edited = { ...loop, edited: { grid: { bpm: 100, beats: 4, steps: 16, bars: 1, notes: [{ step: 2, len: 1, midi: 38 }] }, program: 0, drums: true, muted: false }, use: "edited" };
	const e = effective(edited);
	t.is(e.play, "grid");
	t.is(e.grid.bpm, 100);
	t.true(e.drums);
	// as played: the edit stays, only not played
	const back = effective({ ...edited, use: "played" });
	t.is(back.play, "free");
	t.truthy(back.edited);
});

test("a take replays on the sound it was played on; one without a stored sound says null", (t) => {
	const stored = { tracks: [{ sounds: true, prog: [[0, 33], [1000, 0]], notes: [] }] };
	t.is(programAt(stored, 500), 33);
	t.is(programAt(stored, 1000), 0);
	t.is(programAt({ tracks: [{ prog: [[0, 0]], notes: [] }] }, 500), null);
});

// a fake IndexedDB: transactions commit (or fail) after a delay, so "saved" can be checked against the commit
function fakeDb({ fail = false, ms = 30 } = {}) {
	const committed = [];
	const events = [];
	globalThis.document = Object.assign(new EventTarget(), { addEventListener: EventTarget.prototype.addEventListener });
	document.addEventListener("save:state", (e) => events.push([e.detail.state, committed.length, e.detail.error]));
	globalThis.indexedDB = {
		open() {
			const req = { result: { createObjectStore: () => ({ createIndex() {} }), transaction: () => {
				const t = { error: fail ? new Error("quota") : null, objectStore: () => ({ put: (d) => ((t.doc = d), { result: undefined }), get: () => ({ result: undefined }) }) };
				setTimeout(() => (fail ? t.onerror?.() : (committed.push(t.doc), t.oncomplete?.())), ms);
				return t;
			} } };
			setTimeout(() => (req.onupgradeneeded?.(), req.onsuccess?.()), 1);
			return req;
		},
	};
	return { committed, events };
}

test.serial("createRecording resolves, and says saved, only after the transaction committed", async (t) => {
	const { committed, events } = fakeDb();
	const { createRecording } = await import("../src/lib/store/recordings.js?commit");
	const id = await createRecording({ title: "x" });
	t.is(committed.length, 1);
	t.deepEqual(events.map((e) => [e[0], e[1]]), [["saving", 0], ["saved", 1]]);
	t.is(committed[0].id, id);
});

test.serial("a write that fails says failed, never saved", async (t) => {
	const { events } = fakeDb({ fail: true });
	const { createRecording } = await import("../src/lib/store/recordings.js?fail");
	await createRecording({ title: "x" });
	t.deepEqual(events.map((e) => e[0]), ["saving", "failed"]);
	t.is(events[1][2], "quota");
});
