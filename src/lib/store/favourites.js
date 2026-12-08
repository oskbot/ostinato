/*
  Your favourites, kept on this device: sounds you liked, as bookmarks.
  What you held on the keys is kept as played (its exact notes, so an
  inversion or a voicing with no name stays itself); a library entry is
  kept as itself.

  { "notes:52,55,60": { "notes": [52, 55, 60], "at": "<iso date>" },
    "chord:Am": { "notes": [57, 60, 64], "at": "..." },
    "scale:blues": { "notes": [...], "root": "A", "at": "..." } }

  Fires "ostinato:favourites" on window on every change, with the whole state.
*/
const KEY = "org.internet4000.ostinato.favourites";
const EVENT = "ostinato:favourites";

const tidy = (notes = []) => [...new Set(notes.map(Number).filter(Number.isFinite))].sort((a, b) => a - b);
/** the id of notes you played: "notes:52,55,60", low to high, each once */
export const idOf = (notes) => "notes:" + tidy(notes).join(",");

export const read = () => {
	try {
		const s = JSON.parse(localStorage.getItem(KEY));
		return s && typeof s === "object" && !Array.isArray(s) ? s : {};
	} catch (e) {
		return {};
	}
};
const write = (state) => {
	try {
		localStorage.setItem(KEY, JSON.stringify(state));
	} catch (e) {}
	if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT, { detail: state }));
	return state;
};
export const has = (id, state = read()) => !!state[id];
/** keep: add("notes:52,55,60", { notes }) or add("chord:Am", { notes }); "at" defaults to now */
export const add = (id, { notes = [], at, ...rest } = {}) => {
	const state = read();
	state[id] = { ...rest, notes: id.startsWith("notes:") ? tidy(id.slice(6).split(",")) : tidy(notes), at: at || new Date().toISOString() };
	return write(state);
};
export const remove = (id) => {
	const state = read();
	if (!state[id]) return state;
	delete state[id];
	return write(state);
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
