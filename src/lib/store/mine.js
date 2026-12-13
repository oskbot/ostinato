/*
  Your own version of what a lesson taught, by concept: the tune you made in "Move the gap" is
  your rest. A project like any other (store/recordings.js, the shape a song forked in the
  Sketchpad has: track 1's loop as an edited grid), so the Sketchpad opens it with ?r=take:<id>
  and edits it there; the lesson's own tune is page data and never changes.
  Which project is yours, kept on this device: localStorage ostinato:mine { "<concept>": "<id>" }.

  tuneDoc({ title, bpm, beats, notes, program })  the project document for a one-bar tune (pure)
  keep(concept, tune)   write it: a new project the first time, the same one after; resolves to its id
                        once it is stored (and rejects when it couldn't be)
  mine(concept)         the project id, or null
*/
import { createRecording, updateDoc } from "./recordings.js";

const KEY = "ostinato:mine";
const read = () => {
	try {
		return JSON.parse(localStorage.getItem(KEY)) || {};
	} catch {
		return {};
	}
};
export const mine = (concept) => read()[concept] || null;

/* notes: [{ midi, step, len, vel }] on a grid of 4 steps a beat, one bar */
export const tuneGrid = ({ bpm, beats = 4, notes }) => ({ bpm, beats, steps: beats * 4, bars: 1, notes: notes.map((n) => ({ midi: n.midi, step: n.step, len: n.len ?? 3, vel: n.vel ?? 100 })) });

export const tuneDoc = ({ title, bpm, beats = 4, notes, program = 0, at = new Date().toISOString(), id = Date.now().toString(36) }) => {
	const grid = tuneGrid({ bpm, beats, notes });
	const edited = { at, grid, program, drums: false, muted: false };
	const loop = { id, kind: "loop", from: null, to: null, play: "grid", free: { len: 0, notes: [] }, grid, edited, use: "edited" };
	return { source: "lesson", title, tracks: [{ name: title, ch: 0, role: null, prog: [[0, program]], ctl: [], notes: [], clips: [loop] }] };
};

export async function keep(concept, tune) {
	const was = mine(concept);
	if (was) {
		const grid = tuneGrid(tune);
		const doc = await updateDoc(was, (d) => {
			const loop = d.tracks?.[0]?.clips?.at(-1);
			if (!loop) return;
			loop.edited = { ...(loop.edited || {}), at: new Date().toISOString(), grid, program: tune.program ?? 0, drums: false };
			loop.grid = grid;
			loop.use = "edited";
		});
		if (doc) return was;
	}
	const id = await createRecording(tuneDoc(tune));
	localStorage.setItem(KEY, JSON.stringify({ ...read(), [concept]: id }));
	return id;
}
