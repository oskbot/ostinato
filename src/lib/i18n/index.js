/*
  Languages: English is the main one, German and French follow.
  Interface words live in en.json, de.json, fr.json (same keys; a missing
  one falls back to English). Lesson text sits in the lesson itself as
  { "en": "…", "de": "…", "fr": "…" }, or a plain string for English only.
  Urls: /ex/… is English, /de/ex/… German, /fr/ex/… French.
*/
import en from "./en.json" with { type: "json" };
import de from "./de.json" with { type: "json" };
import fr from "./fr.json" with { type: "json" };

export const LANGS = [
	{ id: "en", name: "English" },
	{ id: "de", name: "Deutsch" },
	{ id: "fr", name: "Français" },
];
export const DEFAULT = "en";
const STRINGS = { en, de, fr };
const ids = LANGS.map((l) => l.id);

/** a word of the interface: t("de", "continue"), t("en", "play_chord", { chord: "Am" }) */
export const t = (lang, key, vars = {}) => {
	const s = STRINGS[lang]?.[key] ?? en[key] ?? key;
	return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
};

/** lesson text in a language: a string is English; an object picks, falling back to English */
export const pick = (text, lang = DEFAULT) => (text == null ? "" : typeof text === "string" ? text : text[lang] ?? text[DEFAULT] ?? "");

/** "de/ex/practice/x" -> "de"; anything else is English */
export const langOf = (path = "") => {
	const first = path.replace(/^\//, "").split("/")[0];
	return ids.includes(first) && first !== DEFAULT ? first : DEFAULT;
};
/** "de/ex/practice/x" -> "ex/practice/x" */
export const stripLang = (path = "") => {
	const p = path.replace(/^\//, "");
	const lang = langOf(p);
	return lang === DEFAULT ? p : p.slice(lang.length).replace(/^\//, "");
};
/** "/ex/practice/x" in German is "/de/ex/practice/x" */
export const localize = (path = "/", lang = DEFAULT) => {
	const p = "/" + stripLang(path);
	if (lang === DEFAULT) return p;
	return p === "/" ? `/${lang}` : `/${lang}${p}`;
};

/** the language of the page the browser shows, for the web components */
export const pageLang = () => (typeof document !== "undefined" && ids.includes(document.documentElement.lang) ? document.documentElement.lang : DEFAULT);
/** t() in the page's language */
export const ui = (key, vars) => t(pageLang(), key, vars);

/* Chord names, in the language and the note names in use:
   en "A minor", de "a-Moll" (school names) or "A-Moll", fr "la mineur".
   Other chords keep their symbol, with the root renamed: "sol7", "H7". */
import { noteName } from "../music/names.js";
const QUALITY = {
	en: { "": "major", m: "minor" },
	de: { "": "Dur", m: "Moll" },
	fr: { "": "majeur", m: "mineur" },
};
export const chordName = (symbol, lang = DEFAULT, system = "letters") => {
	const m = String(symbol).match(/^([A-G][#b]?)(.*)$/);
	if (!m) return String(symbol);
	const root = noteName(m[1], system);
	const q = (QUALITY[lang] || QUALITY.en)[m[2]];
	if (q === undefined) return root + m[2].replace("b5", "♭5");
	if (lang === "de") return `${m[2] === "m" && system === "german" ? root.toLowerCase() : root}-${q}`;
	return `${root} ${q}`;
};
/** a chord symbol with its root renamed: "Am" -> "Am", "la m", "Am"; "Bb7" -> "B♭7", "si♭ 7", "B7" */
export const chordSymbol = (symbol, system = "letters") => {
	const m = String(symbol).match(/^([A-G][#b]?)(.*)$/);
	if (!m) return String(symbol);
	const root = noteName(m[1], system);
	return root + (system === "solfege" && m[2] ? " " : "") + m[2].replace("b5", "♭5");
};
