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
import { DRUMS, BASS, PIANO, FEELS, find, drumHits, hitsAt, bassNotes, pianoNotes } from "./patterns.js";
import { riff, pickBars, barOf } from "./riffs.js";
import { parseChord } from "./chords.js";
import { tidy, decode, MAX_BARS } from "./clip.js";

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

/* how loud the band plays a riff's own parts: its clips' velocity (100 = 1) times these */
export const RIFF_LEVEL = { bass: 0.75, piano: 0.4 };

/*
  bar i of a band (chords loop): its chord, the next, and the bass and piano notes { step, len, midi, level },
  a riff bar's own (chord.riffBar, with bassNotes and pianoNotes) or the patterns on the chord.
  parts: { bass, piano } patterns. The one place the band's notes are made (<jam-band>, jamProject).
*/
export function bandBar(chords, i, parts) {
	const chord = chords[i % chords.length];
	const next = chords[(i + 1) % chords.length];
	if (chord.riffBar != null) {
		const at = (notes, level) => notes.map((n) => ({ step: n.step, len: n.len, midi: n.midi, level: ((n.vel ?? 100) / 100) * level }));
		return { chord, next, bass: at(chord.bassNotes, RIFF_LEVEL.bass), piano: at(chord.pianoNotes, RIFF_LEVEL.piano) };
	}
	return { chord, next, bass: bassNotes(parts.bass, chord, next), piano: pianoNotes(parts.piano, chord, next) };
}

/*
  a band as tracks for the player (audio/player.js), in the order it has always sounded on a step:
  drums (a bar of rows, again and again), bass, piano; a bar of `steps` per chord.
  parts: { drums: { rows }, bass, piano }; programs: { bass, piano }; muted: the parts you play.
  Levels are the band's own (vel = level * 127, not rounded), gates 0.92 for the bass, 0.95 the piano.
*/
export function bandTracks(chords, parts, { programs, muted = new Set(), steps = 16 }) {
	const bars = chords.map((_, i) => bandBar(chords, i, parts));
	const lane = (part) => bars.flatMap((b, i) => b[part].filter((n) => n.step >= 0 && n.step < steps).map((n) => ({ step: n.step + i * steps, len: n.len, midi: n.midi, vel: n.level * 127 })));
	const kit = Array.from({ length: steps }, (_, s) => hitsAt(parts.drums.rows, s).map((h) => ({ step: s, len: 1, midi: h.key, vel: h.level * 127 }))).flat();
	const len = chords.length * steps;
	return [
		{ name: "drums", drums: true, muted: muted.has("drums"), clips: [{ len: steps, notes: kit }] },
		{ name: "bass", program: programs.bass, muted: muted.has("bass"), gate: 0.92, clips: [{ len, notes: lane("bass") }] },
		{ name: "piano", program: programs.piano, muted: muted.has("piano"), gate: 0.95, clips: [{ len, notes: lane("piano") }] },
	];
}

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
	// as loud as the band plays them (RIFF_LEVEL), so the Sketchpad sounds like the lesson
	const along = (c, level) => tidy({ bpm: tempo, beats: 4, steps: STEPS, bars: n, program: c.program, notes: pick.flatMap((b, i) => barOf(c, b).map((x) => ({ ...x, step: x.step + i * STEPS, vel: vel(((x.vel ?? 100) / 100) * level) }))) });
	const drums = drumClip(f, n, tempo);
	return {
		kind: "song",
		id,
		title: r.title,
		bpm: tempo,
		chords: pick.map((b) => r.chords[b] || []),
		changes: pick.map((b) => changesOf(r.chords[b] || [], barOf(r.clips.bass, b))),
		names: ["organ", "bass", "drums"],
		clips: [along(r.clips.piano, RIFF_LEVEL.piano), along(r.clips.bass, RIFF_LEVEL.bass), { ...drums, swing: 0.5 }],
	};
}

export function jamProject({ chords = ["Am", "F", "C", "G"], feel = "rock", bpm = 70, voiceLead: lead = false } = {}) {
	let cs = chords.map(parseChord).filter(Boolean).slice(0, MAX_BARS);
	if (!cs.length) return null;
	if (lead) cs = voiceLead(cs);
	const f = FEELS[feel] || FEELS.rock;
	const bassP = find(BASS, f.bass), pianoP = find(PIANO, f.piano);
	const n = cs.length;
	const bars = cs.map((_, i) => bandBar(cs, i, { bass: bassP, piano: pianoP }));
	const notes = (part) => bars.flatMap((b, i) => b[part].map((x) => ({ midi: x.midi, step: x.step + i * STEPS, len: x.len, vel: vel(x.level) })));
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
			tidy({ bpm, beats: 4, steps: STEPS, bars: n, swing, program: f.programs.piano, notes: notes("piano") }),
			tidy({ bpm, beats: 4, steps: STEPS, bars: n, swing, program: f.programs.bass, notes: notes("bass") }),
			drums,
		],
	};
}

/*
  A project's address, one way. A ref is a string:
    song:<riff>?bars=1+3&bpm=90&feel=rock    jam:Am.F.C.G?feel=rock&bpm=70&vl=1    take:<recording id>    link:<#1/… hash>
  refOf(query, hash) reads it from an address (the query first: r, song, jam; then the hash), null for none;
  queryOf(ref) writes it back as the app's own query (song=…&bars=…, jam=…, r=<id>; link is the hash, no query);
  makeRef(kind, id, params) builds one, params in the order they are written ([[key, value], …]);
  projectOf(ref) is what it opens: { id, kind, … } (the built song or jam, with .params; null if it isn't one),
  a take is { kind: "take", id }, a link { kind: "link", id: the hash, clips }.
  Params keep their order and their empties, so a url made from a ref is character for character the one it came from.
*/
export const makeRef = (kind, id, params = []) => {
	const rest = new URLSearchParams(params).toString();
	return `${kind}:${id}${rest ? "?" + rest : ""}`;
};
export function refOf(query, hash = "") {
	const q = query instanceof URLSearchParams ? query : new URLSearchParams(query);
	if (q.get("r")) return makeRef("take", q.get("r"));
	for (const kind of ["song", "jam"])
		if (q.get(kind)) return makeRef(kind, q.get(kind), [...q].filter(([k]) => k !== kind));
	return hash && hash.length > 1 ? "link:" + hash : null;
}
const split = (ref) => {
	const at = ref.indexOf(":");
	const rest = ref.slice(at + 1);
	// a link's hash may hold ? or &: it is taken whole
	if (ref.startsWith("link:")) return { kind: "link", id: rest, params: new URLSearchParams() };
	const q = rest.indexOf("?");
	return { kind: ref.slice(0, at), id: q < 0 ? rest : rest.slice(0, q), params: new URLSearchParams(q < 0 ? "" : rest.slice(q + 1)) };
};
export function queryOf(ref) {
	const { kind, id, params } = split(ref);
	if (kind === "take") return `r=${encodeURIComponent(id)}`;
	if (kind === "link") return "";
	return new URLSearchParams([[kind, id], ...params]).toString();
}
export function projectOf(ref) {
	if (!ref) return null;
	const { kind, id, params: q } = split(ref);
	if (kind === "take") return { kind, id, ref };
	if (kind === "link") return { kind, id, ref, clips: decode(id) };
	const num = (k) => Number(q.get(k)) || undefined;
	const p = kind === "song"
		? songProject(id, { bars: q.get("bars"), bpm: num("bpm"), feel: q.get("feel") })
		: kind === "jam"
			? jamProject({ chords: id.split(/[.\s]+/).filter(Boolean), feel: q.get("feel") || "rock", bpm: num("bpm") || 70, voiceLead: q.has("vl") })
			: null;
	return p && { ...p, ref, params: q };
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
	const ref = b.song ? makeRef("song", b.song) : makeRef("jam", b.chords.join("."), [["feel", b.feel], ["bpm", String(b.bpm)], ...(b.voiceLead ? [["vl", "1"]] : [])]);
	return { ...b, title: r ? r.title : b.chords.join(" "), artist: r?.artist || null, bpm: b.bpm || r?.bpm, bars: r ? r.clips.piano.bars : b.chords.length, query: queryOf(ref) };
});
