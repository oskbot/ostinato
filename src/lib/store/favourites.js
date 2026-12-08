/*
  Your favourites, kept on this device: sounds you liked, as bookmarks.
  What you held on the keys is kept as played, a one-bar clip of its exact
  notes (so an inversion or a voicing with no name stays itself); a library
  entry is kept as a reference to it, its notes taken from the library.

  stored, ostinato:favourites:
  { $type: "org.internet4000.ostinato.favourite", v: 1, updatedAt, items: {
    "notes:52,55,60": { kind: "clip", clip: { bpm: 90, beats: 4, steps: 16, bars: 1, program: 0, drums: false,
                         notes: [{ midi: 52, step: 0, len: 16 }, …] }, createdAt },
    "chord:Am": { kind: "chord", ref: "Am", createdAt },
    "scale:blues": { kind: "scale", ref: "blues", root: "A", createdAt } } }
  read() hands out { "<id>": { notes, at, root? } }, list() the same as rows.
  Built once from org.internet4000.ostinato.favourites ({ "<id>": { notes, at, root? } }).

  Fires "ostinato:favourites" on window on every change, with the whole state.
*/
import { load, save, oldJSON } from "./doc.js";
import { chordBySlug } from "../music/library.js";
import { intervalById, intervalNotes } from "../music/intervals.js";
import { buildScale } from "../music/scales.js";

const KEY = "ostinato:favourites";
const EVENT = "ostinato:favourites";

const tidy = (notes = []) => [...new Set(notes.map(Number).filter(Number.isFinite))].sort((a, b) => a - b);
/** the id of notes you played: "notes:52,55,60", low to high, each once */
export const idOf = (notes) => "notes:" + tidy(notes).join(",");

/** a library entry's notes, as its page plays them */
const libraryNotes = (kind, ref, root) =>
	(kind === "chord" && chordBySlug(ref)?.voicing) ||
	(kind === "interval" && intervalById(ref) && intervalNotes(intervalById(ref)).midi) ||
	(kind === "scale" && buildScale(ref, root || "C")?.midi) ||
	null;

const item = (id, { notes = [], at, root } = {}) => {
	const kind = id.split(":")[0];
	const createdAt = at || new Date().toISOString();
	if (kind === "notes") {
		const clip = { bpm: 90, beats: 4, steps: 16, bars: 1, program: 0, drums: false, notes: tidy(id.slice(6).split(",")).map((midi) => ({ midi, step: 0, len: 16 })) };
		return { kind: "clip", clip, createdAt };
	}
	const ref = id.slice(id.indexOf(":") + 1);
	const x = { kind, ref, ...(root ? { root } : {}), createdAt };
	// an entry the library doesn't have (any more) keeps the notes it was kept with
	return libraryNotes(kind, ref, root) ? x : { ...x, notes: tidy(notes) };
};
const fromOld = () => ({
	items: Object.fromEntries(
		Object.entries(oldJSON("org.internet4000.ostinato.favourites") || {})
			.filter(([id, v]) => id.includes(":") && v && typeof v === "object")
			.map(([id, v]) => [id, item(id, v)]),
	),
});
const doc = () => load(KEY, "favourite", fromOld);
const shown = (x) => {
	const notes = x.kind === "clip" ? tidy((x.clip?.notes || []).map((n) => n.midi)) : x.notes || libraryNotes(x.kind, x.ref, x.root) || [];
	return { notes, at: x.createdAt, ...(x.root ? { root: x.root } : {}) };
};

export const read = () => {
	const items = doc().items;
	return items && typeof items === "object" ? Object.fromEntries(Object.entries(items).map(([id, x]) => [id, shown(x)])) : {};
};
const write = (items) => {
	save(KEY, { ...doc(), items });
	const state = read();
	if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT, { detail: state }));
	return state;
};
export const has = (id, state = read()) => !!state[id];
/** keep: add("notes:52,55,60") or add("chord:Am"), add("scale:blues", { root: "A" }); "at" defaults to now */
export const add = (id, given = {}) => write({ ...doc().items, [id]: item(id, given) });
export const remove = (id) => {
	const { [id]: gone, ...rest } = doc().items || {};
	return gone ? write(rest) : read();
};
/** newest first: [{ id, kind, ref, notes, at, ... }]; kind is chord, interval, scale or notes */
export const list = (state = read()) =>
	Object.entries(state)
		.map(([id, v]) => ({ ...v, id, kind: id.split(":")[0], ref: id.slice(id.indexOf(":") + 1) }))
		.sort((a, b) => String(b.at).localeCompare(String(a.at)));
export const subscribe = (fn) => {
	const on = () => fn(read());
	const onStorage = (e) => e.key === KEY && fn(read());
	window.addEventListener(EVENT, on);
	window.addEventListener("storage", onStorage);
	fn(read());
	return () => {
		window.removeEventListener(EVENT, on);
		window.removeEventListener("storage", onStorage);
	};
};
