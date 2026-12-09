/*
  A clip: notes in time, and what plays them. Plain data, no DOM, no
  instrument of its own: whatever sends noteon / noteoff can record into
  one, and anything that sounds MIDI can play it.

  { bpm: 90, beats: 4, steps: 16, bars: 4, swing: 0.5,
    program: 0, drums: false, sound: null,
    notes: [{ midi, step, len, vel }] }

  beats is beats in a bar, steps is steps in a bar (beats × the steps in a
  beat: 4 × 4 is sixteenths in 4/4, 3 × 4 sixteenths in 3/4, 4 × 3 triplet
  eighths in 4/4); step and len count in steps. swing is where the
  off-beat half of a beat lands, as a part of the beat (0.5 straight, 2/3
  a triplet swing), like the band's grooves. vel is MIDI velocity, 1–127
  (VEL when left out). program is the General MIDI program it plays on;
  drums: true is the channel 10 kit, where midi is the GM drum key; sound
  names one of our own synths ("fm-epiano"), which a player that doesn't
  have it plays as program.

  A link keeps clips in its hash, nothing on a server. Version 1:

    #1/<bpm>/<beats>.<per beat>/<bars>[/<header option>…]/<clip>/<clip>…
    clip:   p<program> or d (drums) [/<clip option>…] /<group>/<group>…
    group:  <step>-<len>-<note>.<note>…   notes that start and end together
    note:   <midi>, or <midi>v<velocity>
    header options: s<swing, in hundredths of a beat>      (s67)
    clip options:   b<bars> when it differs from the header (b1)
                    n<sound> one of our synths by id          (nfm-epiano)
                    m        muted: kept, shown, not heard          (m)

  Am F C G on the piano, a bar each:
    #1/90/4.4/4/p0/0-16-57.60.64/16-16-53.57.60/32-16-48.52.55/48-16-55.59.62

  Rules for readers, so links last:
  - Only the first field is a version. A different one opens nothing.
  - A word p<n> or d starts a clip, so one link can carry several; each
    keeps its own options and notes.
  - Any other word that starts with a letter is an option. One this
    version doesn't know is skipped and kept: it goes back out, in its
    place (the header's or its clip's), when the link is written again.
  - Only letters, digits, "-", "." and "/". Anything after the last letter
    or digit (a "." or ")" a chat app stuck on) is ignored, and a
    percent-encoded hash reads the same.
  At most MAX_BARS bars and MAX_LINK characters of hash: a four-chord loop
  is about 70, a busy eight-bar melody about 1000.
*/
export const VERSION = 1;
export const MAX_BARS = 8;
export const MAX_LINK = 2000;
export const VEL = 100; // the keys' own velocity on screen and computer keys
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const int = (s) => (/^\d+$/.test(s ?? "") ? Number(s) : NaN);
const round2 = (x) => Math.round(x * 100) / 100;

/** a clip in order: by step, then low to high; each in range, each pitch once per step */
export const tidy = ({ bpm = 90, beats = 4, steps, bars, swing = 0.5, program = 0, drums = false, sound = null, muted = false, notes = [], extra = [] } = {}) => {
	beats = clamp(Math.round(beats) || 4, 1, 16);
	steps = beats * clamp(Math.round((steps || beats * 4) / beats) || 1, 1, 12); // whole steps in a beat
	const ends = notes.map((n) => n.step + n.len);
	bars = clamp(Math.round(bars) || Math.ceil(Math.max(1, ...ends) / steps), 1, MAX_BARS);
	const total = steps * bars;
	const seen = new Set();
	const out = notes
		.map((n) => {
			const note = { midi: clamp(Math.round(n.midi), 0, 127), step: Math.round(n.step), len: Math.max(1, Math.round(n.len)) };
			const vel = Math.round(n.vel ?? VEL);
			if (vel !== VEL) note.vel = clamp(vel, 1, 127);
			return note;
		})
		.filter((n) => n.step >= 0 && n.step < total)
		.map((n) => ({ ...n, len: Math.min(n.len, total - n.step) }))
		.sort((a, b) => a.step - b.step || a.midi - b.midi || b.len - a.len)
		.filter((n) => !seen.has(`${n.step}:${n.midi}`) && seen.add(`${n.step}:${n.midi}`));
	const clip = { bpm: clamp(Math.round(bpm) || 90, 20, 300), beats, steps, bars, swing: clamp(round2(swing) || 0.5, 0.5, 0.75), program: clamp(Math.round(program) || 0, 0, 127), drums: !!drums, sound: sound || null, notes: out };
	if (muted) clip.muted = true;
	if (extra.length) clip.extra = [...extra];
	return clip;
};

const groupsOf = (notes) => {
	const groups = new Map();
	for (const n of notes) {
		const k = `${n.step}-${n.len}`;
		groups.set(k, [...(groups.get(k) || []), n.vel ? `${n.midi}v${n.vel}` : n.midi]);
	}
	return [...groups].map(([k, m]) => `${k}-${m.join(".")}`);
};

/*
  clips -> "1/90/4.4/4/p0/0-16-57.60.64/…" (no "#"). Tempo, metre and swing
  are the first clip's. Like decode's result, the list can carry .bars (the
  header's bars, else the first clip's) and .extra (the header's options
  this version didn't know, given back as they came).
*/
export const encode = (clips, { extra = clips?.extra || [], bars: headBars = clips?.bars } = {}) => {
	const all = (Array.isArray(clips) ? clips : [clips]).map(tidy);
	const { bpm, beats, steps, swing } = all[0];
	const bars = clamp(headBars || all[0].bars, 1, MAX_BARS);
	const head = [VERSION, bpm, `${beats}.${steps / beats}`, bars];
	if (swing !== 0.5) head.push(`s${Math.round(swing * 100)}`);
	head.push(...extra);
	const body = all.flatMap((c) => {
		const own = tidy({ ...c, bpm, beats, steps, swing, bars: c.bars || bars });
		return [c.drums ? "d" : `p${c.program}`, ...(own.bars !== bars ? [`b${own.bars}`] : []), ...(own.sound ? [`n${own.sound}`] : []), ...(own.muted ? ["m"] : []), ...(c.extra || []), ...groupsOf(own.notes)];
	});
	return [...head, ...body].join("/");
};

/** a hash (with or without "#", percent-encoded or not) -> [clip, …] with .extra (the header's unknown options), or null */
export const decode = (hash) => {
	let h = String(hash || "");
	try {
		h = decodeURIComponent(h);
	} catch (e) {}
	h = h.replace(/^#/, "").replace(/[^0-9a-z]+$/, "");
	const [v, bpm, metre, bars, ...words] = h.split("/");
	const m = (metre || "").match(/^(\d+)\.(\d+)$/);
	if (int(v) !== VERSION || !m || [bpm, bars].some((x) => Number.isNaN(int(x)))) return null;
	const beats = Number(m[1]);
	const base = { bpm: int(bpm), beats, steps: beats * Number(m[2]), bars: int(bars), swing: 0.5 };
	const extra = [];
	const clips = [];
	for (const w of words) {
		const head = w.match(/^(?:p(\d+)|(d))$/);
		if (head) {
			clips.push({ ...base, program: Number(head[1] || 0), drums: !!head[2], notes: [], extra: [] });
			continue;
		}
		const c = clips.at(-1);
		if (/^[a-z]/.test(w)) {
			// an option: known ones are read, the rest kept where they were
			if (!c && /^s\d+$/.test(w)) base.swing = Number(w.slice(1)) / 100;
			else if (c && /^b\d+$/.test(w)) c.bars = Number(w.slice(1));
			else if (c && /^n[a-z0-9-]+$/.test(w)) c.sound = w.slice(1);
			else if (c && w === "m") c.muted = true;
			else (c ? c.extra : extra).push(w);
			continue;
		}
		const g = w.match(/^(\d+)-(\d+)-(\d+(?:v\d+)?(?:\.\d+(?:v\d+)?)*)$/);
		if (!g || !c) return null;
		for (const note of g[3].split(".")) {
			const [midi, vel] = note.split("v").map(Number);
			c.notes.push({ midi, step: Number(g[1]), len: Number(g[2]), ...(vel ? { vel } : {}) });
		}
	}
	if (!clips.length) return null;
	const out = clips.map((c) => tidy({ ...c, swing: base.swing }));
	out.extra = extra;
	out.bars = base.bars;
	return out;
};

/** fits in a link? */
export const fits = (clips) => encode(clips).length + 1 <= MAX_LINK;

/*
  What you played, in time, to steps: [{ midi, on, off, vel }] in ms after
  the first downbeat -> notes. A note starts on the nearest step and lasts
  to the nearest step after it, at least one. A note shorter than a step
  (a grace note, a quick stab) keeps one step of its own, on the step
  where it began (rounded down), so it lands before the note it leads
  into rather than on top of it. A note held into the downbeat starts
  there; one let go before it is left out. A key played again cuts the
  one before it short. Velocity is kept as played.
*/
export const quantise = (played, { bpm = 90, steps = 16, beats = 4 } = {}) => {
	const stepMs = (60000 / bpm) * (beats / steps);
	const notes = [];
	for (const p of played) {
		if (p.off <= 0) continue;
		const on = Math.max(0, p.on);
		const short = p.off - on < stepMs;
		const step = short ? Math.floor(on / stepMs) : Math.round(on / stepMs);
		const len = short ? 1 : Math.max(1, Math.round(p.off / stepMs) - step);
		notes.push({ midi: p.midi, step, len, ...(p.vel && p.vel !== VEL ? { vel: p.vel } : {}) });
	}
	notes.sort((a, b) => a.step - b.step);
	const last = new Map();
	for (const n of notes) {
		const before = last.get(n.midi);
		if (before && before.step < n.step && before.step + before.len > n.step) before.len = n.step - before.step;
		last.set(n.midi, n);
	}
	return notes;
};

/*
  A clip back to notes in time, quantise's way round: [{ midi, on, off, vel }]
  in ms from its start, swing and tempo applied. What <note-fall> draws, so a
  clip and a free-time performance go through one view. In the clip's order.
*/
export const timed = (clip) => {
	const c = tidy(clip);
	const ms = (step) => (beatOf(step, c) * 60000) / c.bpm;
	return c.notes.map((n) => ({ midi: n.midi, on: ms(n.step), off: ms(n.step + n.len), vel: n.vel ?? VEL }));
};

/* when a step sounds, in beats from the start: swing moves the off-beat half of each beat */
export const beatOf = (step, { beats = 4, steps = 16, swing = 0.5 } = {}) => {
	const per = steps / beats;
	const beat = Math.floor(step / per);
	const inBeat = step % per;
	if (swing === 0.5 || per % 2 || inBeat !== per / 2) return step / per;
	return beat + swing;
};
