/*
  The session: what the app records, beside the player. A record window is a span of the take
  (store/recordings.js: everything you play on the dock, app-wide), never notes of its own: what
  you played in it is read from the take when it's drawn or when it closes. So a recording is the
  same whichever element asked for it, and it lives as long as the app, not the page.

  openWindow({ owner, from, until, onClose, ...more })  from: perf ms (now by default); until: perf ms
    it closes by itself (a layer's pass), then onClose(notes, window). One window at a time: a new
    one drops the one before. more is kept on the window (a layer's period, pass0).
  windowOf(owner)          the open window, if it's owner's
  heard(owner, at)         what has been played in it so far (until perf ms at): take notes, below
  closeWindow(owner, at)   closes it: its notes, and onClose with them
  dropWindow(owner)        closes it without onClose (a stop, nothing kept)
  subscribe(fn)            fn(window or null) now and on every change

  windowNotes(take, { from, at }) -> [{ on, off, midi, vel }] (pure): the take's own notes that
    start in [from, at), perf ms, times in the take's ms (from its origin); one still held ends at `at`
*/
import { current, isOwn, start as capture } from "../store/recordings.js";

export function windowNotes(take, { from, at }) {
	if (!take) return [];
	const lo = from - take.origin;
	const hi = at - take.origin;
	const out = [];
	for (const n of take.tracks?.[0]?.notes || []) {
		if (!isOwn(n) || n.on < lo || n.on >= hi) continue;
		out.push({ on: n.on, off: n.off ?? Math.max(hi, n.on + 1), held: n.off == null, midi: n.midi, vel: n.vel });
	}
	return out;
}

let win = null;
let timer = null;
const subs = new Set();
const tell = () => subs.forEach((fn) => fn(win));
const now = () => (typeof performance !== "undefined" ? performance.now() : 0);

export function openWindow({ owner, from = now(), until = null, onClose = null, ...more }) {
	clearTimeout(timer);
	capture(); // the take records on any page that has a recorder (the layout starts it too)
	win = { ...more, owner, from, until, onClose };
	if (until != null) timer = setTimeout(() => closeWindow(owner), Math.max(0, until - now()));
	tell();
	return win;
}
export const windowOf = (owner) => (win && win.owner === owner ? win : null);
export const heard = (owner, at = now()) => (windowOf(owner) ? windowNotes(current(), { from: win.from, at }) : []);
export function closeWindow(owner, at = now()) {
	const w = windowOf(owner);
	if (!w) return null;
	const notes = windowNotes(current(), { from: w.from, at });
	win = null;
	clearTimeout(timer);
	tell();
	w.onClose?.(notes, w);
	return notes;
}
export function dropWindow(owner) {
	if (!windowOf(owner)) return;
	win = null;
	clearTimeout(timer);
	tell();
}
export const subscribe = (fn) => (subs.add(fn), fn(win), () => subs.delete(fn));
