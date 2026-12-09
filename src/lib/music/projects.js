/*
  Songs and jams as projects: the band's own music (riffs.js, patterns.js) as tracks of
  clips the Sketchpad opens, plays and edits. Built from the same data <jam-band> plays,
  so they sound the same. Pure data, no DOM.

  songProject(id, { bars, bpm, feel })  a riff ("gypsy-woman"): its organ and bass clips
                                         (the looped bars), and the feel's drums under them
  jamProject({ chords, feel, bpm, voiceLead })  a chord loop: the feel's piano, bass and
                                         drum patterns on each chord, a bar each
  -> { kind: "song"|"jam", title, bpm, chords: [[labels of bar 1], …], names: [track names],
       clips: [piano, bass, drums] }  (clip.js clips, one bar grid: 16 steps, 4 beats)

  voiceLead(chords): each chord takes the inversion nearest the one before (shared with <jam-band>).
  changesOf(labels, bass): where a riff bar's chords change, by its bass.
*/
import { DRUMS, BASS, PIANO, FEELS, find, drumHits, bassNotes, pianoNotes } from "./patterns.js";
import { riff, pickBars, barOf } from "./riffs.js";
import { parseChord } from "./chords.js";
import { tidy, MAX_BARS } from "./clip.js";

const STEPS = 16;
const vel = (level) => Math.max(1, Math.min(127, Math.round(level * 127)));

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

export const changesOf = (labels, bass) => {
	const out = [{ step: 0, label: labels[0] || "" }];
	let prev = bass[0]?.midi;
	for (const n of bass) {
		if (n.midi !== prev && out.length < labels.length) out.push({ step: n.step, label: labels[out.length] });
		prev = n.midi;
	}
	return out;
};

/* the feel's drum rows, a bar each, for n bars */
const drumClip = (feel, n, bpm) => {
	const d = find(DRUMS, feel.drums);
	const hits = drumHits(d.rows);
	const notes = Array.from({ length: n }, (_, b) => hits.map((h) => ({ midi: h.key, step: b * STEPS + h.step, len: 1, vel: vel(h.level) }))).flat();
	return tidy({ bpm, beats: 4, steps: STEPS, bars: n, swing: d.swing ?? 0.5, drums: true, notes });
};

export function songProject(id, { bars, bpm, feel } = {}) {
	const r = riff(id);
	if (!r) return null;
	const pick = pickBars(bars, r.clips.piano.bars).slice(0, MAX_BARS);
	const n = pick.length;
	const tempo = Number(bpm) || r.bpm;
	const f = FEELS[feel || r.feel] || FEELS.rock;
	const along = (c) => tidy({ bpm: tempo, beats: 4, steps: STEPS, bars: n, program: c.program, notes: pick.flatMap((b, i) => barOf(c, b).map((x) => ({ ...x, step: x.step + i * STEPS }))) });
	const drums = drumClip(f, n, tempo);
	return {
		kind: "song",
		id,
		title: r.title,
		bpm: tempo,
		chords: pick.map((b) => r.chords[b] || []),
		changes: pick.map((b) => changesOf(r.chords[b] || [], barOf(r.clips.bass, b))),
		names: ["organ", "bass", "drums"],
		clips: [along(r.clips.piano), along(r.clips.bass), { ...drums, swing: 0.5 }],
	};
}

export function jamProject({ chords = ["Am", "F", "C", "G"], feel = "rock", bpm = 70, voiceLead: lead = false } = {}) {
	let cs = chords.map(parseChord).filter(Boolean).slice(0, MAX_BARS);
	if (!cs.length) return null;
	if (lead) cs = voiceLead(cs);
	const f = FEELS[feel] || FEELS.rock;
	const bassP = find(BASS, f.bass), pianoP = find(PIANO, f.piano);
	const n = cs.length;
	const notes = (fn) => cs.flatMap((c, i) => fn(c, cs[(i + 1) % n]).map((x) => ({ midi: x.midi, step: x.step + i * STEPS, len: x.len, vel: vel(x.level) })));
	const drums = drumClip(f, n, bpm);
	const swing = drums.swing;
	return {
		kind: "jam",
		id: cs.map((c) => c.symbol).join("."),
		title: cs.map((c) => c.symbol).join(" "),
		bpm,
		chords: cs.map((c) => [c.symbol]),
		changes: cs.map((c) => [{ step: 0, label: c.symbol }]),
		names: ["piano", "bass", "drums"],
		clips: [
			tidy({ bpm, beats: 4, steps: STEPS, bars: n, swing, program: f.programs.piano, notes: notes((c, next) => pianoNotes(pianoP, c, next)) }),
			tidy({ bpm, beats: 4, steps: STEPS, bars: n, swing, program: f.programs.bass, notes: notes((c, next) => bassNotes(bassP, c, next)) }),
			drums,
		],
	};
}

/*
  The built-in songs and jams, for Projects and scratches: every riff, and each chord loop
  a lesson plays (tests/projects.js checks that none is missing). query: the Sketchpad's address.
*/
export const BUILT_INS = [
	{ kind: "song", song: "gypsy-woman" },
	{ kind: "jam", chords: ["Am", "F", "C", "G"], feel: "rock", bpm: 70 },
	{ kind: "jam", chords: ["Em", "D"], feel: "rock", bpm: 76 },
	{ kind: "jam", chords: ["Dm7", "G7", "Cmaj7", "Cmaj7"], feel: "swing", bpm: 90, voiceLead: true },
].map((b) => {
	const r = b.song && riff(b.song);
	const q = new URLSearchParams(b.song ? { song: b.song } : { jam: b.chords.join("."), feel: b.feel, bpm: String(b.bpm), ...(b.voiceLead ? { vl: "1" } : {}) });
	return { ...b, title: r ? r.title : b.chords.join(" "), artist: r?.artist || null, bpm: b.bpm || r?.bpm, bars: r ? r.clips.piano.bars : b.chords.length, query: q.toString() };
});
