/*
  What you found, kept on this device: every chord, interval and scale
  you have played yourself, anywhere in the app. Like a pokedex for music:
  the library shows what you found and what's still out there.

  stored, ostinato:found:
  { $type: "org.internet4000.ostinato.found", v: 1, updatedAt,
    items: { "chord:Am": { kind: "chord", ref: "Am", foundAt: "<iso date>" }, … } }
  read() hands out { "chord:Am": "<iso date>", "interval:minor-3rd": "...", … }.
  Built once from org.internet4000.ostinato.collection (that same map).

  Fires "found:new" { id, kind, key } on document when something is found
  for the first time, and "ostinato:found" on window on every change.
*/
import { chords } from "../music/library.js";
import { intervalBySemis } from "../music/intervals.js";
import { load, save, oldJSON } from "./doc.js";

const KEY = "ostinato:found";
const item = (key, at) => ({ kind: key.split(":")[0], ref: key.slice(key.indexOf(":") + 1), foundAt: String(at) });
const fromOld = () => ({ items: Object.fromEntries(Object.entries(oldJSON("org.internet4000.ostinato.collection") || {}).filter(([k]) => k.includes(":")).map(([k, at]) => [k, item(k, at)])) });
const doc = () => load(KEY, "found", fromOld);

export const read = () => Object.fromEntries(Object.entries(doc().items || {}).map(([k, x]) => [k, x.foundAt]));
/** the raw items (kind, ref, foundAt), for Start over's Undo; restore() writes them back */
export const snapshot = () => doc().items || {};
export const restore = (items) => {
	save(KEY, { ...doc(), items });
	window.dispatchEvent(new CustomEvent("ostinato:found", { detail: read() }));
};
export const reset = () => restore({});
export const has = (kind, id, state = read()) => !!state[`${kind}:${id}`];
export const add = (kind, id) => {
	const state = read();
	const key = `${kind}:${id}`;
	if (state[key]) return false;
	state[key] = new Date().toISOString();
	const d = doc();
	save(KEY, { ...d, items: { ...d.items, [key]: item(key, state[key]) } });
	window.dispatchEvent(new CustomEvent("ostinato:found", { detail: state }));
	document.dispatchEvent(new CustomEvent("found:new", { detail: { kind, id, key } }));
	return true;
};
/** what you found, by day, newest first: [{ day: "2026-12-08", items: [{ kind, id, at }] }] (days in local time) */
const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const history = (state = read()) => {
	const days = new Map();
	Object.entries(state)
		.map(([key, at]) => ({ kind: key.split(":")[0], id: key.slice(key.indexOf(":") + 1), at: String(at) }))
		.filter((x) => !Number.isNaN(Date.parse(x.at)))
		.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
		.forEach((x) => {
			const day = dayOf(new Date(x.at));
			if (!days.has(day)) days.set(day, []);
			days.get(day).push(x);
		});
	return [...days].map(([day, items]) => ({ day, items }));
};
export const subscribe = (fn) => {
	const on = () => fn(read());
	const onStorage = (e) => e.key === KEY && fn(read());
	window.addEventListener("ostinato:found", on);
	window.addEventListener("storage", onStorage);
	fn(read());
	return () => {
		window.removeEventListener("ostinato:found", on);
		window.removeEventListener("storage", onStorage);
	};
};

/* listen to what you play (not demos): a held chord or a two-note interval is found */
const pcsKey = (pcs) => [...new Set(pcs)].sort((a, b) => a - b).join(",");
// some chords share their keys (C6 is Am7, Cdim7 is E♭dim7): the lowest note you hold picks the root
const CHORDS_BY_PCS = Map.groupBy(chords, (c) => pcsKey(c.voicing.map((m) => m % 12)));
export const chordOf = (notes) => {
	const all = CHORDS_BY_PCS.get(pcsKey(notes.map((m) => m % 12)));
	return all && (all.find((c) => c.voicing[0] % 12 === Math.min(...notes) % 12) || all.find((c) => c.written) || all[0]);
};
export const listen = (target = document) => {
	const held = new Set();
	let timer;
	const check = () => {
		const notes = [...held].sort((a, b) => a - b);
		if (notes.length >= 3) {
			const c = chordOf(notes);
			if (c) add("chord", c.slug);
		} else if (notes.length === 2) {
			const iv = intervalBySemis(notes[1] - notes[0]);
			if (iv) add("interval", iv.id);
		}
	};
	const on = (e) => {
		const d = e.detail;
		if (!d || d.demo || d.midi == null) return;
		if (e.type === "noteon") held.add(Number(d.midi));
		else held.delete(Number(d.midi));
		// a chord's notes land a few ms apart: judge once they've settled
		clearTimeout(timer);
		if (e.type === "noteon") timer = setTimeout(check, 120);
	};
	// a scale is found when you play it through, up its page's quest
	const onQuest = (e) => {
		const m = /^scale-(.+)$/.exec(e.detail?.id || "");
		if (m) add("scale", m[1]);
	};
	target.addEventListener("noteon", on, true);
	target.addEventListener("noteoff", on, true);
	target.addEventListener("quest:done", onQuest, true);
	return () => {
		target.removeEventListener("noteon", on, true);
		target.removeEventListener("noteoff", on, true);
		target.removeEventListener("quest:done", onQuest, true);
	};
};
