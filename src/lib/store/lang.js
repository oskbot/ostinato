/* the language of the interface: English, Deutsch or Français, or "auto" for
   the device's own (navigator.languages). Kept on this device (localStorage
   ostinato:lang). The language in use is always <html lang>: components read
   it from there (pageLang() in i18n), and a change tells everyone with a
   "lang:change" event on document, after "names:change" for the note names
   that follow it (html[data-names]). app.html sets both before the page draws. */
import { LANGS, DEFAULT } from "../i18n/index.js";
import { systemFor } from "./names.js";
const KEY = "ostinato:lang";
const IDS = LANGS.map((l) => l.id);

/** the device's language, if we have it: "de-AT" is de */
export const deviceLang = () => {
	const list = (typeof navigator !== "undefined" && (navigator.languages?.length ? navigator.languages : [navigator.language])) || [];
	return list.map((l) => String(l).slice(0, 2).toLowerCase()).find((l) => IDS.includes(l)) || DEFAULT;
};
/** what you picked: "auto", "en", "de" or "fr" */
export function chosen() {
	try {
		const l = localStorage.getItem(KEY);
		return IDS.includes(l) ? l : "auto";
	} catch (e) {
		return "auto";
	}
}
/** the language in use */
export const lang = (pick = chosen()) => (pick === "auto" ? deviceLang() : pick);

/** put a language on the page: html lang, the note names, and tell everyone */
export function apply(pick = chosen()) {
	const l = lang(pick);
	const html = document.documentElement;
	const was = html.lang;
	html.lang = l;
	html.dataset.names = systemFor(l);
	if (was !== l) {
		document.dispatchEvent(new CustomEvent("names:change", { detail: { names: html.dataset.names } }));
		document.dispatchEvent(new CustomEvent("lang:change", { detail: { lang: l } }));
	}
	return l;
}
export function setLang(pick) {
	try {
		pick === "auto" ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, pick);
	} catch (e) {}
	return apply(pick);
}
