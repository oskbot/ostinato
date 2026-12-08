/*
  Pure helpers for <quest-practice>: circle of fourths, up-and-down sequences,
  and building the quest data for a scale, chord, or interval in any key.
*/
import { buildScale, pcOf } from "./scales.js";
import { kindById, rootFor, symbolOf } from "./kinds.js";
import { parseChord } from "./chords.js";
import { intervalById, intervalNotes } from "./intervals.js";

/** the twelve keys around the circle of fourths */
export const FOURTHS = ["C", "F", "Bb", "Eb", "Ab", "Db", "F#", "B", "E", "A", "D", "G"];

const indexOfRoot = (root) => {
	const pc = pcOf(root);
	const i = FOURTHS.findIndex((r) => pcOf(r) === pc);
	return i < 0 ? 0 : i;
};

/** next key around the circle of fourths */
export const nextFourth = (root = "C") => FOURTHS[(indexOfRoot(root) + 1) % 12];

/** all twelve keys around the circle of fourths, starting from root */
export const fourthsFrom = (root = "C") => {
	const start = indexOfRoot(root);
	return FOURTHS.map((_, i) => FOURTHS[(start + i) % 12]);
};

/** append the descent without repeating the top note */
export const upAndDown = (notes) => (notes.length < 2 ? [...notes] : [...notes, ...notes.slice(0, -1).reverse()]);

/** build quest data for a library entry in a key */
export const practiceQuest = ({ kind, id, root = "C", upDown = false }) => {
	if (kind === "scale") {
		const s = buildScale(id, root);
		if (!s) return null;
		const up = [...s.sharps, s.sharps[0]];
		const upDisp = [...s.notes, s.notes[0]];
		return {
			id: `scale-${s.id}`,
			type: "sequence",
			notes: upDown ? upAndDown(up) : up,
			display: upDown ? upAndDown(upDisp) : upDisp,
			midi: upDown ? upAndDown(s.midi) : s.midi,
			root: s.root,
			scaleName: s.name.toLowerCase(),
			upDown,
		};
	}
	if (kind === "chord") {
		const k = kindById(id);
		if (!k) return null;
		const r = rootFor(k, root);
		const sym = symbolOf(k, r);
		const c = parseChord(sym);
		if (!c) return null;
		return {
			id: `lib-${sym.replace("#", "sharp")}`,
			type: "chord",
			notes: c.sharps,
			display: c.notes,
			midi: c.voicing,
			windowMs: 1200,
			root: r,
			symbol: sym,
		};
	}
	if (kind === "interval") {
		const iv = intervalById(id);
		if (!iv) return null;
		const r = FOURTHS[indexOfRoot(root)];
		const n = intervalNotes(iv, r);
		return {
			id: `iv-${iv.id}-${r.toLowerCase()}`,
			type: "sequence",
			notes: upDown ? upAndDown(n.sharps) : n.sharps,
			display: upDown ? upAndDown(n.names) : n.names,
			midi: upDown ? upAndDown(n.midi) : n.midi,
			root: r,
			intervalName: iv.name.toLowerCase(),
			upDown,
		};
	}
	return null;
};
