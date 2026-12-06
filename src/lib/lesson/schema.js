/*
  A lesson is data: a title, one line of intro, the library entries it uses,
  and steps of a few kinds, each drawn by its own template (src/lib/lesson).
  Text is { "en": "…", "de": "…", "fr": "…" } or a plain string (English).

  {
    "title": {…}, "intro": {…},
    "uses": ["chord:Em", "interval:minor-3rd"],
    "steps": [
      { "type": "hear",    "notes": "E G B", "marks": "root 3rd 5th", "say": {…} },
      { "type": "play",    "quests": [{ "find": "E" }, { "chord": "Em" }, { "notes": "E B", "say": {…} }, { "seq": "A2 F2 C3 G2", "say": {…} }] },
      { "type": "compare", "chords": ["Em", "E"], "say": {…} },
      { "type": "jam",     "chords": ["Em", "D"], "bpm": 76, "say": {…} },
      { "type": "quiz",    "kinds": "major minor", "rounds": 8 },
      { "type": "explain", "say": {…} }
    ],
    "why": [{…}, {…}]     paragraphs in the "Why does this work?" fold
  }
  A quest is one of: find (a note, any octave), chord (a chord symbol),
  notes (keys held together), seq (keys in order); say overrides its label.
*/
import { parseChord } from "../music/chords.js";
import { LANGS } from "../i18n/index.js";

export const STEP_TYPES = ["hear", "play", "compare", "jam", "quiz", "explain"];
const KINDS = ["chord", "interval", "scale", "note"];
const LANG_IDS = LANGS.map((l) => l.id);
const NOTE = /^[A-G][#b]?\d?$/;

/** every problem with a lesson, as readable lines; [] when it's fine */
export function check(lesson, { name = "lesson", langs = LANG_IDS } = {}) {
	const bad = [];
	const at = (where, msg) => bad.push(`${name} ${where}: ${msg}`);
	const text = (where, v, required = true) => {
		if (v == null) return required && at(where, "missing text");
		if (typeof v === "string") return langs.length > 1 && at(where, `only English; needs ${langs.join(", ")}`);
		if (typeof v !== "object") return at(where, "text is a string or { en, de, fr }");
		for (const l of langs) if (typeof v[l] !== "string" || !v[l].trim()) at(where, `no ${l}`);
		for (const l of Object.keys(v)) if (!LANG_IDS.includes(l)) at(where, `unknown language ${l}`);
	};
	const chord = (where, c) => parseChord(c) || at(where, `not a chord: ${c}`);
	const notes = (where, s) => (typeof s === "string" && s.trim() && s.trim().split(/\s+/).every((n) => NOTE.test(n))) || at(where, `not notes: ${s}`);

	if (!lesson || typeof lesson !== "object") return [`${name}: not an object`];
	text("title", lesson.title);
	text("intro", lesson.intro);
	if (!Array.isArray(lesson.uses)) at("uses", "a list like [\"chord:Am\"]");
	else for (const u of lesson.uses) KINDS.includes(String(u).split(":")[0]) && String(u).split(":")[1] ? 0 : at("uses", `not a library id: ${u}`);
	if (!Array.isArray(lesson.steps) || !lesson.steps.length) at("steps", "needs at least one step");
	(lesson.steps || []).forEach((s, i) => {
		const w = `step ${i + 1} (${s?.type})`;
		if (!STEP_TYPES.includes(s?.type)) return at(w, `type is one of ${STEP_TYPES.join(", ")}`);
		if (s.say != null || s.type === "explain") text(`${w} say`, s.say);
		if (s.type === "hear") s.chord ? chord(w, s.chord) : notes(w, s.notes);
		if (s.type === "play") {
			if (!Array.isArray(s.quests) || !s.quests.length) return at(w, "quests: a list");
			s.quests.forEach((q, j) => {
				const qw = `${w} quest ${j + 1}`;
				const ways = ["find", "chord", "notes", "seq"].filter((k) => q[k] != null);
				if (ways.length !== 1) return at(qw, "one of find, chord, notes, seq");
				if (q.find && !/^[A-G][#b]?$/.test(q.find)) at(qw, `find a note name: ${q.find}`);
				if (q.chord) chord(qw, q.chord);
				if (q.notes) notes(qw, q.notes);
				if (q.seq) notes(qw, q.seq);
				if ((q.notes || q.seq) && q.say == null) at(qw, "notes and seq need a say");
				if (q.say != null) text(`${qw} say`, q.say);
			});
		}
		if (s.type === "compare") (Array.isArray(s.chords) && s.chords.length === 2 ? s.chords.forEach((c) => chord(w, c)) : at(w, "chords: two of them"));
		if (s.type === "jam") {
			(Array.isArray(s.chords) && s.chords.length ? s.chords.forEach((c) => chord(w, c)) : at(w, "chords: a list"));
			if (s.bpm != null && !(s.bpm >= 40 && s.bpm <= 200)) at(w, "bpm 40 to 200");
		}
	});
	if (lesson.why != null) (Array.isArray(lesson.why) ? lesson.why.forEach((p, i) => text(`why ${i + 1}`, p)) : at("why", "a list of paragraphs"));
	return bad;
}
