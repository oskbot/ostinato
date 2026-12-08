/* One search over everything: lessons, chords, scales, intervals, notes and pages.
   Pure: give it a query, get results with a title, a type, a link and notes to play.
   Note names count in every system (C, do, H, Cis…), and a note in the query
   picks the root: "c major" is the C major scale and the C chord, "ré mineur" D minor. */
import { chords } from "./music/library.js";
import { SCALES, ROOTS, buildScale, pcOf } from "./music/scales.js";
import { INTERVALS, intervalNotes } from "./music/intervals.js";
import { noteName } from "./music/names.js";
import { KINDS, kindById } from "./music/kinds.js";
import { NOTES } from "./music/notes.js";
import { pretty } from "./music/chords.js";

export const TYPES = [
	["lesson", "Lessons"],
	["chord", "Chords"],
	["scale", "Scales"],
	["interval", "Intervals"],
	["note", "Notes"],
	["page", "Pages"],
];

export const norm = (s = "") =>
	String(s).toLowerCase().replaceAll("♯", "#").replaceAll("♭", "b").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const words = (...parts) => norm(parts.flat().filter(Boolean).join(" ")).split(/[^a-z0-9#]+/).filter(Boolean);

// other languages' words for the same thing
const SAME = { dur: "major", majeur: "major", moll: "minor", mineur: "minor", gamme: "scale", tonleiter: "scale", accord: "chord", akkord: "chord", septieme: "seventh", septime: "seventh", quinte: "fifth", quarte: "fourth", tierce: "third", terz: "third", oktave: "octave" };

// every name a note goes by, as pitch class
const NOTE = {};
{
	const add = (name, pc, as = r) => (NOTE[norm(name)] ??= { pc, as });
	let r;
	for (r of ["C", "C#", "Db", "D", "D#", "Eb", "E", "F", "F#", "Gb", "G", "G#", "Ab", "A", "A#", "Bb", "B"]) {
		const pc = pcOf(r);
		add(r, pc);
		add(noteName(r, "solfege"), pc);
		add(noteName(r, "solfege").replace("♯", "#").replace("♭", "b"), pc);
		if (r !== "B" && r !== "Bb") add(noteName(r, "german"), pc);
	}
	add("h", 11, "B");
	for (const [w, pc] of [["dob", 11], ["reb", 1], ["mib", 3], ["solb", 6], ["lab", 8], ["sib", 10], ["sol#", 8], ["re#", 3], ["do#", 1], ["fa#", 6], ["la#", 10]]) add(w, pc, null);
}
const rootOf = (n) => (ROOTS.includes(n.as) ? n.as : ROOTS.find((r) => pcOf(r) === n.pc));

/** everything there is to find, built once */
let INDEX, DOCS;
const index = (docs = []) =>
	(INDEX = DOCS === docs ? INDEX : ((DOCS = docs), [
		...docs.map((d) => ({ ...d, words: words(d.title, d.sub, d.text) })),
		// a kind first: "maj7" is the major seventh, then its twelve chords
		...KINDS.map((k, n) => ({
			type: "chord",
			kind: true,
			n: n - KINDS.length,
			title: k.name,
			sub: `${k.symbol ? pretty("C" + k.symbol).slice(1).replace("b5", "♭5") + " · " : ""}${k.mood}`,
			href: `/library/chords/${k.id}`,
			midi: chords.find((c) => c.kind === k.id).voicing,
			quality: k.symbol,
			words: words(k.name, k.id, k.symbol, k.mood, "chord", "kind"),
		})),
		...chords.map((c, n) => ({
			type: "chord",
			n,
			title: c.label,
			sub: `${c.quality} · ${c.notes.map(pretty).join(" ")}`,
			href: `/library/chords/${c.slug}`,
			midi: c.voicing,
			quality: c.quality,
			pc: pcOf(c.root),
			words: words(c.symbol, c.quality, kindById(c.kind).symbol, c.mood, "chord"),
		})),
		...SCALES.map((s) => ({
			type: "scale",
			scale: s,
			title: s.name,
			sub: s.mood,
			href: `/library/scales/${s.id}`,
			words: words(s.name, s.aka, s.family, s.mood, s.id, "scale"),
		})),
		...INTERVALS.map((iv) => ({
			type: "interval",
			title: iv.name,
			sub: `${iv.semis} half steps · ${iv.mood}`,
			href: `/library/intervals/${iv.id}`,
			midi: intervalNotes(iv).midi,
			words: words(iv.name, iv.id, iv.short, iv.mood, "interval", iv.semis + ""),
		})),
		...NOTES.map((x) => ({
			type: "note",
			note: x.name,
			title: x.name,
			sub: "",
			href: `/library/notes/${x.id}`,
			midi: [x.midi],
			pc: x.pc,
			words: words("note", "key"),
		})),
	]));

/** how well one word of the query fits an entry: 3 a whole word, 2 the start of one, 1 inside one, 0 not at all */
const fit = (w, entry) => {
	let best = 0;
	for (const e of entry.words) {
		if (e === w) return 3;
		if (w.length > 1 && e.startsWith(w)) best = 2;
		else if (w.length > 3 && e.includes(w) && best < 1) best = 1;
	}
	return best;
};

/**
 * search(query, { type, system }) -> [{ type, title, sub, href, midi, kind }] (kind: true for a chord kind, not a chord)
 * docs: lessons and pages, { type, title, sub, href, text } (content.js has import.meta.glob, so it comes in from outside).
 * type: one of TYPES, or all. system: how to write note names (letters, german, solfege).
 */
export function search(query, { type = "", system = "letters", limit = 60, docs = [] } = {}) {
	const ws = words(query).map((w) => SAME[w] || w);
	if (!ws.length) return [];
	// a word that is a note name is the root, unless it also fits as a word (do, la, mi…)
	const notes = ws.filter((w) => w in NOTE);
	const asked = notes.length ? NOTE[notes[0]] : null;
	const pc = asked?.pc ?? null;
	// the rest of the query, to rank an exact name first: "c major" is Major before Bati (major)
	const rest = ws.filter((w) => w !== notes[0]).join(" ");
	const name = (r) => noteName(r, system);
	const out = [];
	for (const e of index(docs)) {
		if (type && e.type !== type) continue;
		if (pc !== null && e.pc !== undefined && e.pc !== pc) continue;
		let score = 0, ok = true, usedNote = false;
		for (const w of ws) {
			const f = fit(w, e);
			const isRoot = w in NOTE && !usedNote && (e.pc === NOTE[w].pc || (e.type === "scale" && NOTE[w].pc === pc));
			if (isRoot) (usedNote = true), (score += 3);
			// a note name only finds pages by the whole word: "do" is C, not Docs
			else if (f && !(w in NOTE && f < 3)) score += f;
			else if (w === "chord" && e.type === "chord") score += 1;
			else { ok = false; break; }
		}
		if (!ok) continue;
		const names = [e.title, e.quality, e.scale?.name, e.scale?.id.replaceAll("-", " "), ...(e.scale?.aka || [])].filter(Boolean).map(norm);
		if (rest && names.some((t) => t === rest)) score += 4 + (e.kind ? 1 : 0);
		else if (rest && names.some((t) => rest.split(" ").every((w) => t.split(/[^a-z0-9#]+/).includes(w)))) score += 2;
		// a scale asked for in a key: C major, ré mineur
		if (e.type === "scale" && usedNote && !rest) continue;
		if (e.type === "scale" && usedNote) {
			const root = rootOf(asked);
			const s = buildScale(e.scale.id, root);
			out.push({ ...e, title: `${name(root)} ${e.scale.name.toLowerCase()}`, sub: s.notes.map(name).join(" "), href: `${e.href}?key=${encodeURIComponent(root)}`, midi: [...s.midi, s.midi[0] + 12], gap: 280, score: score + 1 });
			continue;
		}
		if (e.type === "note") {
			const spelled = asked && asked.pc === e.pc && asked.as ? asked.as : e.note;
			out.push({ ...e, title: name(spelled), sub: ["letters", "german", "solfege"].map((sys) => noteName(spelled, sys)).filter((n, i, a) => a.indexOf(n) === i).join(" · "), score: score + 1 });
			continue;
		}
		if (e.type === "scale") out.push({ ...e, midi: buildScale(e.scale.id, "C").midi, gap: 280, score });
		else out.push({ ...e, score });
	}
	const order = Object.fromEntries(TYPES.map(([t], i) => [t, i]));
	return out
		.sort((a, b) => b.score - a.score || order[a.type] - order[b.type] || (a.n ?? 0) - (b.n ?? 0) || a.title.length - b.title.length || a.title.localeCompare(b.title))
		.slice(0, limit)
		.map(({ words, scale, pc, note, score, quality, n, ...r }) => r);
}
