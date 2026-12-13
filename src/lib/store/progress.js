/*
  Your progress, kept on this device (localStorage). No account needed.
  Later the same document syncs to a personal atproto space when you sign in.

  stored, ostinato:progress:
  { $type: "org.internet4000.ostinato.progress", v: 1,
    steps: { "<page path>": { doneAt: "<iso date>" } }, last: "<page path>", updatedAt }
  read() hands out { steps: { "<page path>": { done: "<iso date>" } }, last }, as pages read it.
  Built once from org.internet4000.ostinato.progress ({ steps: { p: { done } }, last }).

  Fires "ostinato:progress" on window with the new state whenever it changes,
  also when another tab changes it.
*/
import { load, save, oldJSON } from "./doc.js";
import { movedTo } from "../stages.js";
const KEY = "ostinato:progress";
/* days still to wait before a step that waits on another is due: 0 when it's due (or waits on nothing, or is done), counted in your own days */
export const daysLeft = (doneAt, wait, now = new Date()) => {
	if (!doneAt) return 0;
	const day = (d) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
	return Math.max(0, day(new Date(doneAt)) + wait - day(now));
};

const empty = () => ({ steps: {}, last: null });
const map = (steps, from, to) => Object.fromEntries(Object.entries(steps || {}).map(([p, s]) => [p, s?.[from] ? { [to]: s[from] } : {}]));
const fromOld = () => {
	const o = oldJSON("org.internet4000.ostinato.progress") || {};
	return { steps: map(o.steps, "done", "doneAt"), last: o.last || null };
};

// a step that moved counts as done (or last) at its new path
const follow = (steps) => Object.fromEntries(Object.entries(steps).map(([p, s]) => [movedTo(p), s]));
export const read = () => {
	const d = load(KEY, "progress", fromOld);
	return { steps: follow(map(d.steps, "doneAt", "done")), last: movedTo(d.last) || null };
};
const write = (state) => {
	const d = load(KEY, "progress", fromOld);
	save(KEY, { ...d, steps: map(state.steps, "done", "doneAt"), last: state.last || null });
	window.dispatchEvent(new CustomEvent("ostinato:progress", { detail: state }));
	return state;
};

export const markDone = (path) => {
	const state = read();
	if (state.steps[path]?.done) return state;
	state.steps[path] = { ...state.steps[path], done: new Date().toISOString() };
	return write(state);
};
export const visit = (path) => {
	const state = read();
	if (state.last === path) return state;
	state.last = path;
	return write(state);
};
export const isDone = (path, state = read()) => !!state.steps[path]?.done;
export const reset = () => write(empty());
/** write back a snapshot read() once gave (Start over's Undo) */
export const restore = write;
/** mark many steps done at once (jumping ahead, or a code from another device) */
export const markAll = (paths, last = null) => {
	const state = read();
	const now = new Date().toISOString();
	for (const p of paths) if (!state.steps[p]?.done) state.steps[p] = { ...state.steps[p], done: now };
	if (last) state.last = last;
	return write(state);
};

/** subscribe(fn): fn(state) now and on every change; returns unsubscribe */
export const subscribe = (fn) => {
	const on = (e) => fn(e.detail || read());
	const onStorage = (e) => e.key === KEY && fn(read());
	window.addEventListener("ostinato:progress", on);
	window.addEventListener("storage", onStorage);
	fn(read());
	return () => {
		window.removeEventListener("ostinato:progress", on);
		window.removeEventListener("storage", onStorage);
	};
};
