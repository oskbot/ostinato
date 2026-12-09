/* <jam-band>'s chords: a symbol parsed and voiced, voice-led from the one before, labelled, and where a riff bar's chords change. */
import { parseChord as parse } from "../music/chords.js";
import { named } from "../i18n/index.js";

/* a bar's chords as shown: "Am7 B♭maj7" */
export const label = (c) => (c.labels ? c.labels.map((l) => named(l)).join(" ") : named(c.symbol));

/* the steps where a riff bar's chords change: wherever the bass moves to a new note */
export const changesOf = (labels, bass) => {
	const out = [{ step: 0, label: labels[0] || "" }];
	let prev = bass[0]?.midi;
	for (const n of bass) {
		if (n.midi !== prev && out.length < labels.length) out.push({ step: n.step, label: labels[out.length] });
		prev = n.midi;
	}
	return out;
};

// Chord symbol -> { label, names, voicing (right hand, from E3 up), bass (octave 2) }
export const parseChord = (symbol) => {
	const c = parse(symbol);
	if (!c) throw new Error(`jam-band: unknown chord "${symbol}"`);
	return { ...c, names: c.sharps };
};

// voice-lead: each chord takes the inversion nearest the one before,
// so the hand barely moves (root position for the first chord)
const inversions = (v) => v.map((_, i) => [...v.slice(i), ...v.slice(0, i).map((m) => m + 12)]);

export const voiceLead = (chords) => {
	let prev = null;
	return chords.map((c) => {
		if (prev) {
			const options = inversions(c.voicing).flatMap((v) => [v, v.map((m) => m - 12)]).filter((v) => v[0] >= 50 && v.at(-1) <= 79);
			const cost = (v) => v.reduce((sum, m, i) => sum + Math.abs(m - (prev[i] ?? prev.at(-1))), 0);
			c = { ...c, voicing: options.sort((a, b) => cost(a) - cost(b))[0] || c.voicing };
		}
		prev = c.voicing;
		return c;
	});
};


