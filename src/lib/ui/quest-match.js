import { pcOf } from "../music/scales.js";

/*
  When does a note finish a quest? Pure rules, so they can be tested.
  The point: someone playing on purpose passes; someone noodling doesn't.
  - a single note counts only on its own: no other key held or just played
  - a sequence starts on a key played on its own, and starts over on a wrong note
    (striking the last right one again is fine)
  - a chord counts only when what you hold (or, one key at a time, just played)
    is that chord and nothing else

  hands = listen(); hear(hands, "noteon" | "noteoff", note, now) for every note,
  then check(quest, progress, note, hands, now) -> { done, progress } on a noteon.
*/

// a key alone: nothing else held, nothing else begun this long before it
export const ALONE_MS = 400;
// how long a step just done stays up, ticked, before the next one
export const BEAT_MS = 900;

export const listen = () => ({ held: new Map(), played: [] });

export const hear = (hands, type, note, now) => {
	if (type === "noteon") {
		hands.held.set(note.midi, note);
		hands.played = hands.played.filter((p) => now - p.at < 3000).concat({ ...note, at: now });
	} else hands.held.delete(note.midi);
};

// what the hands are doing now: keys held, and keys begun in the last ms
export const around = (hands, now, ms) => {
	const notes = new Map(hands.held);
	for (const p of hands.played) if (now - p.at <= ms) notes.set(p.midi, p);
	return [...notes.values()];
};

// a quest is matched by pitch, never by spelling: C# and Db are the same key.
// pcOf wants an upper-case letter and a lower-case b (not B) for a flat; -1 for junk.
export const pc = (name) => {
	const m = /^([A-G])(#{0,2}|b{0,2})$/i.exec(String(name || "").trim());
	return m ? pcOf(m[1].toUpperCase() + m[2].toLowerCase()) : -1;
};

export const matches = (note, target) =>
	!!target && (target.kind === "midi" ? note.midi === target.value : target.kind === "name" && pc(note.name) === pc(target.value));

// a quest can wait on a device: param="reverb.amount" min="100" counts the notes only
// once that knob is turned that far. read(device, param) gives its value now.
export const gateOpen = (q, read) => {
	if (!q.param) return true;
	const [device, param] = String(q.param).split(".");
	const v = Number(read(device, param));
	if (!Number.isFinite(v)) return false;
	return !(q.min != null && v < q.min) && !(q.max != null && v > q.max);
};

const targetOf = (q) =>
	q.type === "pressNote" ? { kind: "midi", value: q.midi } : q.type === "pressNoteName" ? { kind: "name", value: (q.name || "").toUpperCase() } : null;

export const check = (q, progress = {}, note, hands, now) => {
	if (q.done) return { done: true, progress };
	if (q.type === "pressAnyNote") return { done: true, progress };
	if (q.type === "pressNote" || q.type === "pressNoteName") {
		const t = targetOf(q);
		const done = matches(note, t) && around(hands, now, ALONE_MS).every((n) => matches(n, t));
		return { done, progress };
	}
	const tokens = q.tokens || [];
	if (!tokens.length) return { done: false, progress };
	if (q.type === "sequence") {
		const start = () => (matches(note, tokens[0]) && around(hands, now, ALONE_MS).every((n) => matches(n, tokens[0])) ? 1 : 0);
		let i = progress.index || 0;
		if (i === 0) i = start();
		else if (matches(note, tokens[i])) i++;
		else if (!matches(note, tokens[i - 1])) i = start();
		return { done: i >= tokens.length, progress: { index: i } };
	}
	if (q.type === "chord") {
		// holding two or more: what you hold and anything just struck (a finger moved off a key is gone);
		// one key at a time (a mouse): what you just played
		const notes = around(hands, now, hands.held.size > 1 ? ALONE_MS : q.windowMs || 1000);
		const done = notes.every((n) => tokens.some((t) => matches(n, t))) && tokens.every((t) => notes.some((n) => matches(n, t)));
		return { done, progress };
	}
	return { done: false, progress };
};

/* the keys a quest lights, from the notes on a keyboard ([{ midi, name }], any order).
   A name means one key near the middle: the first at or above midi 56 (middle C for "C"),
   each next name the next such key up, a name said twice in a row the same key (A A E E is two keys).
   A sequence lights only what's still to play from step `index`, so a walk wider than the
   phone's keys (C to C) frames itself as you go. */
export const FLOOR = 56;
export const lights = (q, notes, index = 0) => {
	const tokens = q.tokens || (q.midi != null ? [{ kind: "midi", value: q.midi }] : q.name ? [{ kind: "name", value: q.name }] : []);
	if (!tokens.length || !notes.length) return [];
	const keys = [...notes].sort((a, b) => a.midi - b.midi);
	let floor = keys.at(-1).midi < FLOOR + 12 ? keys[0].midi : FLOOR;
	const picked = [];
	for (const t of tokens) {
		const last = picked.at(-1);
		const again = t.kind === "name" && last?.t.kind === "name" && pc(last.t.value) === pc(t.value) && last;
		if (again) { picked.push({ t, midi: again.midi }); continue; }
		const hit = keys.find((n) => (t.kind === "midi" ? n.midi === t.value : pc(n.name) === pc(t.value) && n.midi >= floor));
		picked.push({ t, midi: hit?.midi });
		if (hit && t.kind === "name") floor = hit.midi + 1;
	}
	const from = q.type === "sequence" ? Math.min(index, tokens.length - 1) : 0;
	return [...new Set(picked.slice(from).map((p) => p.midi).filter((m) => m != null))];
};

/* white keys from the lowest to the highest of these, both counted */
export const whiteSpan = (midi) => {
	const w = (m) => Math.floor(m / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][m % 12];
	return midi.length ? w(Math.max(...midi)) - w(Math.min(...midi)) + 1 : 0;
};

/* notes kept as played (a favourite): any octave counts, but the kept bass
   stays the bass, so C/E needs E lowest. The chord rule above, plus the bass.
   hear() the hands with note names by sharp (C, C#, …), as quests do. */
const SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const named = (midi) => ({ midi, name: SHARP[((midi % 12) + 12) % 12] });
export const playedVoicing = (midi, hands, now, windowMs = 1000) => {
	if (!midi.length) return false;
	const tokens = [...new Set(midi.map((m) => named(m).name))].map((value) => ({ kind: "name", value }));
	if (!check({ type: "chord", tokens, windowMs }, {}, null, hands, now).done) return false;
	const notes = around(hands, now, hands.held.size > 1 ? ALONE_MS : windowMs);
	return Math.min(...notes.map((n) => n.midi)) % 12 === Math.min(...midi) % 12;
};
