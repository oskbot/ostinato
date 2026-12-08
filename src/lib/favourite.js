/*
  A favourite in words: its name when it has one, what it is, its notes, and
  its library page. Shared by the Favourites page and the dock's <keep-list>.
  describe({ id, kind, ref, notes, root }) -> { title, sub, label, text, href, query, gap }
  (href is a path from the site's root, like "/library/chords/C")
*/
import { chordBySlug } from "./music/library.js";
import { intervalById, intervalBySemis } from "./music/intervals.js";
import { scaleById } from "./music/scales.js";
import { detectChord } from "./music/notation.js";
import { NAMES, parseChord } from "./music/chords.js";
import { ui, chordName, pageLang, named as name, namesInUse } from "./i18n/index.js";

// notes and chords as the page names them (C, H, do); matching stays on letters
const named = (m) => name(NAMES[m % 12]);
const pcOf = (n) => NAMES.indexOf(n.replace(/^([A-G])b$/, (_, l) => NAMES[(NAMES.indexOf(l) + 11) % 12]));
const label = (x) => ({ ...x, label: x.sub && x.sub !== x.title ? `${x.title}, ${x.sub}` : x.title });

export const describe = (f) => {
	const notes = f.notes || [];
	const text = notes.map(named).join(" ");
	const base = { ...f, text, gap: 0 };
	if (f.kind === "chord") {
		const c = chordBySlug(f.ref);
		return label({ ...base, title: c ? name(c.symbol) : f.ref, sub: text, href: c && `/library/chords/${c.slug}` });
	}
	if (f.kind === "interval") {
		const iv = intervalById(f.ref);
		return label({ ...base, title: iv?.name || f.ref, sub: text, href: iv && `/library/intervals/${iv.id}`, gap: 500 });
	}
	if (f.kind === "scale") {
		const s = scaleById(f.ref);
		const root = f.root || "C";
		return label({ ...base, title: s ? `${name(root)} ${s.name.toLowerCase()}` : f.ref, sub: text, href: s && `/library/scales/${s.id}`, query: `?key=${encodeURIComponent(root)}`, gap: 220 });
	}
	// notes as you played them
	if (notes.length === 2) {
		const iv = intervalBySemis(notes[1] - notes[0]);
		if (iv) return label({ ...base, title: iv.name, sub: text, href: `/library/intervals/${iv.id}` });
	}
	const sym = notes.length >= 3 && detectChord(notes);
	if (!sym) return label({ ...base, title: text, sub: ui("fav_no_name") });
	const root = sym.match(/^[A-G][#b]?/)[0];
	const bass = notes[0] % 12;
	const turned = bass !== pcOf(root);
	// which chord tone is lowest: the 3rd is the first inversion, the 5th the second, the 7th the third
	const n = turned ? (parseChord(sym)?.steps || []).indexOf((bass - pcOf(root) + 12) % 12) : 0;
	const inversion = n >= 1 && n <= 3 ? ui(`fav_inversion_${n}`) : ui("fav_bass", { note: named(notes[0]) });
	const entry = chordBySlug(sym.replace("#", "sharp"));
	return {
		...base,
		title: name(sym) + (turned ? `/${named(notes[0])}` : ""),
		sub: chordName(sym, pageLang(), namesInUse()) + (turned ? `, ${inversion}` : "") + ` · ${text}`,
		label: [name(sym) + (turned ? `/${named(notes[0])}` : ""), chordName(sym, pageLang(), namesInUse()) + (turned ? `, ${inversion}` : "")].join(", "),
		href: entry && `/library/chords/${entry.slug}`,
	};
};

/* to the Sketchpad: a chord held a bar, or (a scale, an interval) one note after another */
import { decode, encode, tidy, MAX_BARS } from "./music/clip.js";
export const sketchNotes = (f) =>
	f.gap ? f.notes.map((midi, i) => ({ midi, step: i * 2, len: 2 })) : f.notes.map((midi) => ({ midi, step: 0, len: 0 })) // len 0: the whole bar;
/** the stored sketch (ostinato:sketch, as a link's text) with these notes in a new bar after its last: new text, or null when it's full */
export const appendToSketch = (text, notes) => {
	const clips = decode(text) || [tidy({ bars: 1 })];
	const c = clips[0];
	const last = Math.max(0, ...c.notes.map((n) => n.step + n.len));
	const from = c.notes.length ? Math.ceil(last / c.steps) * c.steps : 0;
	const moved = notes.map((n) => ({ ...n, step: n.step + from, len: n.len || c.steps }));
	const bars = Math.max(c.notes.length ? c.bars : 1, Math.ceil(Math.max(...moved.map((n) => n.step + n.len)) / c.steps));
	if (bars > MAX_BARS) return null;
	const next = [tidy({ ...c, bars, notes: [...c.notes, ...moved] }), ...clips.slice(1)];
	return encode(Object.assign(next, { extra: clips.extra || [], bars: Math.max(bars, clips.bars || 0) }));
};
