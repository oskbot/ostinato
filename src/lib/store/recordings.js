/*
  Recordings: everything played on the dock, on any page (the keys on screen,
  computer keys, a MIDI keyboard), in free time, as played, and the sounds the
  app plays on the dock (a card, a lesson's Play, a loop) as source: "app",
  with their label. Not the band (its own engine), not hidden notes (an ear
  quiz's answer), not a replay; a loop for its first 2 minutes after the last
  ask. Each opening of the app is one recording, a scratch; a reload carries
  on with the same one (its id in sessionStorage), a new tab starts another,
  and so does coming back after a gap (last note over 30 minutes ago or on
  another day; on load, pageshow or the tab showing again): the old one stays in All.
  Nothing is saved before your first own note: app sounds alone save nothing. Saved on this device in IndexedDB (db "ostinato", store
  "recordings"), never overwritten by another and never deleted but by you:
  delete moves one to the trash, which empties itself after 30 days.
  A title makes a scratch a project, the same document.

  The document (notes/data-models.md §3):
    { $type, v: 1, id, source: "played", title: null, startedAt, endedAt,
      ppq: null, tempo: [], meter: [],          tempo [[ms, bpm]], meter [[ms, beats, unit]], when known
      tracks: [{ name, ch, role, prog: [[ms, program]], ctl: [], notes: [{ on, off, midi, vel, source?, label? }] }],
      clips: ["1/90/…"] }                        phrases cut from it for the Sketchpad, as link text
  on / off are ms from startedAt. source "app" with label (what the page called it)
  is the app's sound; no source is your own (so older recordings read as yours).
  Counts, length and phrase() are own notes only.

  Every write says how it went: save:state { id, state: "saving" | "saved" | "failed" } on document, "saved" only after the transaction committed;
  updateDoc and createRecording resolve then too.

  Writes are batched: when the browser is idle (at most 5 s after a change,
  so also during continuous playing), and on hide and pagehide. Never per note.

  start()           listen (once, from the layout) and pick up this tab's recording after a reload
  current()         this tab's recording, with origin (its startedAt in performance.now() time); null before a note
  subscribe(fn)     fn(current()) now and on every change; returns unsubscribe
  phrase(gap)       the notes since the last silence longer than gap ms (4 s), held ones ended now
  addClip(text)     keep a clip cut from this recording
  appNote(note)     a note the app played on its own engine (home's loop), as an app note
  list()            every saved recording (a promise)
  get(id), rename(id, title)
  trash(id), untrash(id)   to the trash (trashedAt) and back; list() drops what sat there 30 days
  destroy(id | ids)        delete for ever
  summary(doc)      { ms, n }: how long, how many notes
  order(docs)       projects first (by name), then scratches newest first
*/
import { transport } from "../audio/transport.js";
import { soundRegistry } from "../piano/sound-registry.js";

const GAP = 4000;
const DB = "ostinato";
const STORE = "recordings";
const SESSION = "ostinato:recording";
const $type = "org.internet4000.ostinato.recording";

let rec = null;
const held = new Map(); // midi -> note still sounding

/* the GM program the keys play on now, or null (drums, one of our own synths): the take remembers it, so its replay sounds the same */
function keysProgram() {
	if (typeof document === "undefined") return null;
	const p = soundRegistry.get(document.querySelector("piano-audio")?.selectedSoundId)?.program;
	return Number.isInteger(p) ? p : null;
}
/* track.prog [[ms, program]] follows the keys' sound as you play; track.sounds says this take stored it (older ones didn't: they replay on the keys' sound) */
function noteProgram(track, at) {
	const p = keysProgram();
	if (p == null) return;
	if (!track.sounds) {
		track.sounds = true;
		track.prog = [[0, p]];
	} else if (track.prog.at(-1)?.[1] !== p) track.prog.push([at, p]);
}
/** the program a note of this take was played on, or null when the take didn't store it */
export const programAt = (doc, ms) => {
	const t = doc?.tracks?.[0];
	if (!t?.sounds) return null;
	let p = null;
	for (const [at, v] of t.prog || []) if (at <= ms + 0.5) p = v;
	return p ?? t.prog?.[0]?.[1] ?? null;
};
const subs = new Set();
let listening = false;
let dirty = false;
let idle = 0;
let asked = false;

const tell = () => subs.forEach((fn) => fn(rec));
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const round = (ms) => Math.round(ms * 10) / 10;

/* the db, opened once; null where there is none (no IndexedDB, private mode that refuses) */
let dbp = null;
function db() {
	if (dbp) return dbp;
	dbp = new Promise((ok) => {
		try {
			const req = indexedDB.open(DB, 1);
			req.onupgradeneeded = () => {
				const s = req.result.createObjectStore(STORE, { keyPath: "id" });
				s.createIndex("startedAt", "startedAt");
			};
			req.onsuccess = () => ok(req.result);
			req.onerror = req.onblocked = () => ok(null);
		} catch (e) {
			ok(null);
		}
	});
	return dbp;
}
async function tx(mode, fn) {
	const d = await db();
	if (!d) return undefined;
	return new Promise((ok) => {
		try {
			const t = d.transaction(STORE, mode);
			const req = fn(t.objectStore(STORE));
			t.oncomplete = () => ok(req?.result);
			t.onerror = t.onabort = () => ok(undefined);
		} catch (e) {
			ok(undefined);
		}
	});
}
/* a write that says whether it committed: { ok, error }, resolved only at the transaction's oncomplete */
async function commit(fn) {
	const d = await db();
	if (!d) return { ok: false, error: "no storage" };
	return new Promise((done) => {
		try {
			const t = d.transaction(STORE, "readwrite");
			fn(t.objectStore(STORE));
			t.oncomplete = () => done({ ok: true });
			t.onerror = t.onabort = () => done({ ok: false, error: String(t.error?.message || t.error || "write failed") });
		} catch (e) {
			done({ ok: false, error: String(e?.message || e) });
		}
	});
}
/* save:state { id, state: "saving" | "saved" | "failed", error? } on document around each write: "saved" only once the transaction committed */
async function put(doc) {
	const tell = (state, error) => typeof document !== "undefined" && document.dispatchEvent(new CustomEvent("save:state", { detail: { id: doc.id, state, ...(error ? { error } : {}) } }));
	tell("saving");
	const { ok, error } = await commit((s) => s.put(doc));
	tell(ok ? "saved" : "failed", error);
	return ok;
}

/* what goes to disk: the document without the clock it runs on */
const stored = (r) => {
	const { origin, ...doc } = r;
	return doc;
};
let flight = Promise.resolve(true); // the newest write of this tab's recording
function save() {
	// a scratch is kept from its first own note: browsing that only played the app's sounds saves nothing
	if (!rec || !dirty || !rec.tracks[0].notes.some(isOwn)) return flight;
	dirty = false;
	const notes = rec.tracks[0].notes;
	const end = Math.max(0, ...notes.map((n) => n.off ?? n.on));
	rec.endedAt = new Date(Date.parse(rec.startedAt) + end).toISOString();
	flight = put(stored(rec));
	if (!asked) {
		asked = true;
		navigator.storage?.persist?.().catch(() => {});
	}
	return flight;
}
function later() {
	dirty = true;
	if (idle) return;
	const run = () => ((idle = 0), save());
	idle = typeof requestIdleCallback === "function" ? requestIdleCallback(run, { timeout: 5000 }) : setTimeout(run, 2000);
}

function fresh(now) {
	const id = newId();
	try {
		sessionStorage.setItem(SESSION, id);
	} catch (e) {}
	return {
		$type, v: 1, id, source: "played", title: null,
		startedAt: new Date().toISOString(), endedAt: null,
		ppq: null, tempo: [], meter: [],
		tracks: [{ name: "Piano", ch: 0, role: null, prog: [[0, 0]], ctl: [], notes: [] }],
		clips: [],
		origin: now,
	};
}

/* log the transport's tempo and meter onto a recording, deduped against the last entry */
export function recordTransport(doc, at, { bpm, beats } = {}) {
	if (!doc) return false;
	let changed = false;
	const ms = Math.max(0, round(at));
	if (Number.isFinite(bpm) && bpm > 0) {
		doc.tempo ||= [];
		const last = doc.tempo.at(-1);
		if (!last || last[1] !== bpm) {
			doc.tempo.push([ms, bpm]);
			changed = true;
		}
	}
	if (Number.isFinite(beats) && beats > 0) {
		doc.meter ||= [];
		const last = doc.meter.at(-1);
		if (!last || last[1] !== beats || last[2] !== 4) {
			doc.meter.push([ms, beats, 4]);
			changed = true;
		}
	}
	return changed;
}

/* active tempo and meter at timestamp ms in a recording, falling back to transport / defaults */
export function tempoAt(doc, ms = 0, fallback = {}) {
	let bpm = fallback?.bpm || 90;
	let beats = fallback?.beats || 4;
	for (const [at, v] of doc?.tempo || []) if (at <= ms + 0.5 && v > 0) bpm = v;
	for (const [at, v] of doc?.meter || []) if (at <= ms + 0.5 && v > 0) beats = v;
	return { bpm, beats };
}

/* the app's own sounds (a card, a lesson's Play, a loop) are recorded too, as source: "app",
   with what the page called them; never hidden ones (an ear quiz's answer), never a replay,
   and a loop only for its first 2 minutes after the last ask */
export const isOwn = (n) => !n.source || n.source === "own";
const LOOP_CAP = 120000;
let ask = { at: -Infinity, label: null };
let paused = false;
const appHeld = new Map(); // midi -> app note still sounding
function onAsk(e) {
	const d = e.detail || {};
	if (d.hidden || d.hold != null || d.again) return;
	ask = { at: performance.now(), label: d.label || null };
}
/** a replay pauses recording while it plays (true), and resumes (false) */
export const pause = (on = true) => (paused = !!on);

function onNote(e) {
	const d = e.detail;
	if (!d || d.midi == null || !e.target.closest?.("piano-app")) return;
	if (d.demo) return onAppNote(e);
	const midi = Number(d.midi);
	const now = performance.now();
	if (!rec) {
		if (e.type !== "noteon") return;
		rec = fresh(now);
		recordTransport(rec, 0, transport);
		logClick(rec);
	}
	const at = round(now - rec.origin);
	recordTransport(rec, at, transport);
	const was = held.get(midi);
	if (was) {
		was.off = Math.max(at, was.on + 1);
		held.delete(midi);
	}
	if (e.type === "noteon") {
		const note = { on: at, midi, vel: Number(d.velocity) || 100 };
		noteProgram(rec.tracks[0], at);
		rec.tracks[0].notes.push(note);
		held.set(midi, note);
	}
	later();
	tell();
}

function onAppNote(e) {
	const d = e.detail;
	const midi = Number(d.midi);
	const now = performance.now();
	const was = appHeld.get(midi);
	if (e.type === "noteoff") {
		if (!was || !rec) return;
		was.off = Math.max(round(now - rec.origin), was.on + 1);
		appHeld.delete(midi);
		later();
		return tell();
	}
	if (paused || d.hidden || now - ask.at > LOOP_CAP) return;
	if (!rec) {
		rec = fresh(now);
		recordTransport(rec, 0, transport);
	}
	const at = round(now - rec.origin);
	if (was) was.off = Math.max(at, was.on + 1);
	const note = { on: at, midi, vel: Number(d.velocity) || 100, source: "app" };
	if (ask.label) note.label = ask.label;
	rec.tracks[0].notes.push(note);
	appHeld.set(midi, note);
	later();
	tell();
}

/** a note the app played on its own engine (home's loop), told when it's heard: on / off in performance.now() ms */
export function appNote({ midi, on, off, vel = 100, label = null }) {
	if (paused || !rec) return;
	const note = { on: round(on - rec.origin), off: round(off - rec.origin), midi: Number(midi), vel, source: "app" };
	if (label) note.label = label;
	rec.tracks[0].notes.push(note);
	later();
	tell();
}

/* whether the click was sounding, and its grid: click [[ms, on, beat0]] (beat0: ms in the take of its
   downbeat), logged as it changes, so a loop cut later knows to snap to it or keep your timing */
function logClick(doc, s = transport) {
	const on = !!(s.running && s.click);
	const last = doc.click?.at(-1);
	const beat0 = on && transport.perfOf ? round(transport.perfOf(s.t0) - doc.origin) : null;
	if (last && last[1] === on && (!on || last[2] === beat0)) return false;
	(doc.click ||= []).push([Math.max(0, round(performance.now() - doc.origin)), on, beat0]);
	return true;
}
/** the click at ms in a recording: null when it was off, else { beat0 } */
export function clickAt(doc, ms) {
	let c = null;
	for (const [at, on, beat0] of doc?.click || []) if (at <= ms + 0.5) c = on ? { beat0 } : null;
	return c;
}
/** keep a loop cut from this tab's recording (track 1's grid/free clips); the newest is the one that plays */
export function addLoop(loop) {
	if (!rec || !loop) return;
	const t = rec.tracks[0];
	t.clips = [...(t.clips || []).filter((c) => c.id !== loop.id), loop];
	later();
	save();
	tell();
}
/** the loop that plays: the newest of track 1's clips, or null */
export const loopOf = (doc) => doc?.tracks?.[0]?.clips?.at(-1) || null;

/**
  change a recording from elsewhere (the Sketchpad editing its loop and layers): fn(doc) changes it in place.
  This tab's own live one is changed where it lives (and saved as it always is); another is read, changed, written.
*/
export async function updateDoc(id, fn) {
	if (rec?.id === id) {
		fn(rec);
		later();
		const written = save();
		tell();
		await written;
		return stored(rec);
	}
	const doc = await tx("readonly", (s) => s.get(id));
	if (!doc) return null;
	fn(doc);
	await put(doc);
	return doc;
}
/**
  what a loop's or a layer's clip plays now: its edited version (from the Sketchpad) when that's the one chosen,
  else as played. Both are kept: "As played" and "Edited" switch between them until a new edit replaces the edited one.
  clip.edited = { at, grid: { bpm, beats, steps, bars, notes }, program, drums, muted }, clip.use = "edited" | "played"
*/
export const effective = (clip) =>
	clip?.use === "edited" && clip.edited ? { ...clip, play: "grid", grid: clip.edited.grid, program: clip.edited.program, drums: !!clip.edited.drums, muted: !!clip.edited.muted } : clip;
/** switch a loop (and its layers) between as played and edited */
export const useVersion = (id, loopId, use) =>
	updateDoc(id, (doc) => {
		for (const c of [loopOfId(doc, loopId), ...layersOf(doc, loopId).map((t) => t.clips[0])]) if (c?.edited) c.use = use;
	});
const loopOfId = (doc, id) => doc?.tracks?.[0]?.clips?.find((c) => c.id === id) || null;

/** a new recording made whole elsewhere (a song or jam forked in the Sketchpad): written as it is; returns its id */
export async function createRecording(doc) {
	const full = { $type, v: 1, id: newId(), source: "song", title: null, startedAt: new Date().toISOString(), endedAt: null, ppq: null, tempo: [], meter: [], clips: [], ...doc };
	await put(full);
	return full.id;
}

/* layers recorded on top of a loop: each its own track (role "layer"), one clip that plays with that loop */
export const layersOf = (doc, loopId) => (doc?.tracks || []).filter((t) => t.role === "layer" && t.clips?.[0]?.of === loopId);
/** add a layer track to this tab's recording: { id, name, program, clip } */
export function addLayer({ id, name, program = 0, clip }) {
	if (!rec) return null;
	const track = { id, name, ch: 0, role: "layer", prog: [[0, program]], ctl: [], notes: [], clips: [clip] };
	rec.tracks = [...rec.tracks.filter((t) => t.id !== id), track];
	later();
	save();
	tell();
	return track;
}
/** drop a layer track; returns it, for undo (addLayer puts it back) */
export function removeLayer(id) {
	const t = rec?.tracks.find((x) => x.id === id && x.role === "layer");
	if (!t) return null;
	rec.tracks = rec.tracks.filter((x) => x !== t);
	later();
	save();
	tell();
	return t;
}

/* a scratch is over after a gap: its last note more than 30 minutes ago, or on another day */
const STALE = 30 * 60 * 1000;
function stale(doc) {
	const notes = doc.tracks?.[0]?.notes || [];
	const last = Date.parse(doc.startedAt) + Math.max(0, ...notes.map((n) => n.off ?? n.on));
	return Date.now() - last > STALE || new Date(last).toDateString() !== new Date().toDateString();
}
/* end this tab's scratch: saved, out of the tab; what you play next starts a new one */
function close() {
	if (rec) {
		dirty = true;
		save();
	}
	rec = null;
	held.clear();
	try {
		sessionStorage.removeItem(SESSION);
	} catch (e) {}
	tell();
}
/* back to the app after a gap (a phone keeps a tab for days): a fresh scratch; the old one stays in All */
function freshen() {
	if (rec && !held.size && !running && stale(rec)) close();
}
let running = false;

/* after a reload: carry on with this tab's recording, its clock where it was, unless it's over */
async function pickUp() {
	let id = null;
	try {
		id = sessionStorage.getItem(SESSION);
	} catch (e) {}
	if (!id) return;
	const doc = await get(id);
	if (!doc || rec) return; // gone, or you've already played into a new one
	if (stale(doc)) return void close();
	const notes = doc.tracks?.[0]?.notes || [];
	const end = Math.max(0, ...notes.map((n) => n.off ?? n.on));
	notes.forEach((n) => n.off == null && (n.off = end)); // held when the page went: ended there
	rec = { ...doc, origin: performance.now() - (Date.now() - Date.parse(doc.startedAt)) };
	tell();
}

export function start() {
	if (listening || typeof document === "undefined") return;
	listening = true;
	document.addEventListener("noteon", onNote, true);
	document.addEventListener("noteoff", onNote, true);
	document.addEventListener("notes:play", onAsk, true);
	transport.subscribe((s) => {
		running = s.running;
		if (!rec) return;
		if (recordTransport(rec, performance.now() - rec.origin, s)) later();
		if (logClick(rec, s)) later();
	});
	const flush = () => save();
	document.addEventListener("visibilitychange", () => (document.visibilityState === "hidden" ? flush() : freshen()));
	addEventListener("pagehide", flush);
	addEventListener("pageshow", freshen);
	pickUp();
}

export const current = () => rec;
/** this tab's recording id, even before a reload has picked it up again (it's in sessionStorage), or null */
export const currentId = () => {
	if (rec) return rec.id;
	try {
		return sessionStorage.getItem(SESSION);
	} catch (e) {
		return null;
	}
};

export function subscribe(fn) {
	subs.add(fn);
	fn(rec);
	return () => subs.delete(fn);
}

/* your own notes only: what Edit in Sketchpad takes */
export const phrase = (gap = GAP) => (rec ? phraseOf(rec.tracks[0].notes.filter(isOwn), performance.now() - rec.origin, gap) : []);

export function addClip(text) {
	if (!rec || !text) return;
	rec.clips = [...(rec.clips || []), text];
	later();
	tell();
}

export const TRASH_DAYS = 30;
export async function list() {
	let all = (await tx("readonly", (s) => s.getAll())) || [];
	// the one thing that ever goes on its own: what sat in the trash for 30 days
	const old = Date.now() - TRASH_DAYS * 864e5;
	const gone = all.filter((d) => d.trashedAt && Date.parse(d.trashedAt) < old);
	if (gone.length) {
		await tx("readwrite", (s) => gone.forEach((d) => s.delete(d.id)));
		all = all.filter((d) => !gone.includes(d));
	}
	// this tab's newest notes may not be on disk yet
	return rec?.tracks[0].notes.some(isOwn) ? [...all.filter((d) => d.id !== rec.id), stored(rec)] : all;
}
export const get = (id) => (rec?.id === id ? Promise.resolve(stored(rec)) : tx("readonly", (s) => s.get(id)));

export async function rename(id, title) {
	const t = String(title || "").trim() || null;
	if (rec?.id === id) {
		rec.title = t;
		later();
		save();
		return tell();
	}
	const doc = await get(id);
	if (doc) await tx("readwrite", (s) => s.put({ ...doc, title: t }));
}
/* to the trash: kept, out of the list, for 30 days; this tab's own is saved first and what you play next starts a new one */
export async function trash(id) {
	if (rec?.id === id) {
		dirty = true;
		save();
		rec = null;
		held.clear();
		dirty = false;
		try {
			sessionStorage.removeItem(SESSION);
		} catch (e) {}
		tell();
	}
	const doc = await tx("readonly", (s) => s.get(id));
	if (doc) await tx("readwrite", (s) => s.put({ ...doc, trashedAt: new Date().toISOString() }));
}
/* out of the trash, back in the list */
export async function untrash(id) {
	const doc = await tx("readonly", (s) => s.get(id));
	if (doc) await tx("readwrite", (s) => s.put({ ...doc, trashedAt: null }));
}
/* for ever: only from the trash */
export const destroy = (ids) => tx("readwrite", (s) => [].concat(ids).forEach((id) => s.delete(id)));

/* how long and how many of your own notes (the app's sounds don't count) */
export function summary(doc) {
	const notes = (doc?.tracks?.flatMap((t) => t.notes) || []).filter(isOwn);
	const ms = notes.length ? Math.max(...notes.map((n) => n.off ?? n.on)) - Math.min(...notes.map((n) => n.on)) : 0;
	return { ms, n: notes.length };
}
export const order = (docs) => [
	...docs.filter((d) => d.title).sort((a, b) => a.title.localeCompare(b.title)),
	...docs.filter((d) => !d.title).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1)),
];

/* the last phrase of notes in time, held ones ended at now */
export function phraseOf(notes, now, gap = GAP) {
	// a phrase starts at a note that begins more than gap after everything before it has ended
	let from = 0;
	let ended = -Infinity;
	notes.forEach((n, i) => {
		if (n.on - ended > gap) from = i;
		ended = Math.max(ended, n.off ?? now);
	});
	return notes.slice(from).map((n) => ({ ...n, off: n.off ?? now }));
}
