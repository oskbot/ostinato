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

/*
  What plays belongs to the app, not the page (landing 11): a loop carried by the session keeps
  playing while its page goes (home to the Project view, the same take in two views), and its view
  picks it up again when it comes back. What stops a carried loop:
    - a page arriving whose own music takes the clock (a band, a tap-along): stopsOnArrival(root)
    - another owner taking the transport, or the transport stopping
    - notes:stop (the header's stop)
  carry(owner, stop)   owner's playing goes on without its element; stop() ends it
  uncarry(owner)       its element stopped it itself
  carrying(owner)      it's carried now
  stopCarried()        stop every carried loop
  arrive(root)         a page has arrived (the layout, after a navigation): stop if it takes the clock
  startSession(transport)  listen (the layout, once)
*/
export const TAKES_CLOCK = "jam-band, beat-tap";
export const stopsOnArrival = (root) => !!root?.querySelector?.(TAKES_CLOCK);

const carried = new Map(); // owner -> stop
export const carry = (owner, stop) => void carried.set(owner, stop);
export const uncarry = (owner) => void carried.delete(owner);
export const carrying = (owner) => carried.has(owner);
export function stopCarried(only = null) {
	for (const [owner, stop] of [...carried]) {
		if (only && only(owner)) continue;
		carried.delete(owner);
		stop();
	}
}
export const arrive = (root) => stopsOnArrival(root) && stopCarried();
let started = false;
export function startSession(transport) {
	if (started || typeof document === "undefined") return;
	started = true;
	document.addEventListener("notes:stop", () => stopCarried());
	transport.subscribe((s) => stopCarried((owner) => s.running && s.owner === owner));
}

/*
  Handing a carried loop to another view at a pass's downbeat (the Sketchpad taking home's loop, so what it
  draws is what sounds): onNextPass(owner, fn) asks for owner's next pass; the loop calls passed(owner, t)
  as a pass begins at audio time t, before it schedules that pass. If someone asked, the pass returns true:
  the loop plays nothing more, and fn(t) runs just after (out of the clock's tick) to start at t.
*/
const passHooks = new Map();
export const onNextPass = (owner, fn) => void passHooks.set(owner, fn);
export const cancelNextPass = (owner) => void passHooks.delete(owner);
export function passed(owner, t) {
	const fn = passHooks.get(owner);
	if (!fn) return false;
	passHooks.delete(owner);
	setTimeout(() => fn(t), 0);
	return true;
}
