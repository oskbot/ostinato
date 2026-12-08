/*
  This session's recording: everything played on the dock, on any page (the
  keys on screen, computer keys, a MIDI keyboard), in free time, as played.
  Not the band, not notes a page plays itself (demo). Shaped as the
  `recording` document (notes/data-models.md §3), kept in memory only for
  now; storing it comes next, behind these same functions.

  start()          listen (once, from the layout)
  current()        { startedAt, origin, tracks: [{ name, ch, notes: [{ on, off?, midi, vel }] }] },
                   on / off in ms from the first note (origin, in performance.now() time); null before one
  subscribe(fn)    fn(current()) now and on every note; returns unsubscribe
  phrase(gap)      the notes since the last silence longer than gap ms (4 s), held ones ended now
*/
const GAP = 4000;
let rec = null;
const held = new Map(); // midi -> note still sounding
const subs = new Set();
let listening = false;

const tell = () => subs.forEach((fn) => fn(rec));

function onNote(e) {
	const d = e.detail;
	if (!d || d.demo || d.midi == null || !e.target.closest?.("piano-app")) return;
	const midi = Number(d.midi);
	const now = performance.now();
	if (!rec) {
		if (e.type !== "noteon") return;
		rec = { startedAt: new Date().toISOString(), origin: now, tracks: [{ name: "Piano", ch: 0, notes: [] }] };
	}
	const at = now - rec.origin;
	const was = held.get(midi);
	if (was) {
		was.off = Math.max(at, was.on + 1);
		held.delete(midi);
	}
	if (e.type === "noteon") {
		const note = { on: at, midi, vel: Number(d.velocity) || 100 };
		rec.tracks[0].notes.push(note);
		held.set(midi, note);
	}
	tell();
}

export function start() {
	if (listening || typeof document === "undefined") return;
	listening = true;
	document.addEventListener("noteon", onNote, true);
	document.addEventListener("noteoff", onNote, true);
}

export const current = () => rec;

export function subscribe(fn) {
	subs.add(fn);
	fn(rec);
	return () => subs.delete(fn);
}

export const phrase = (gap = GAP) => (rec ? phraseOf(rec.tracks[0].notes, performance.now() - rec.origin, gap) : []);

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
