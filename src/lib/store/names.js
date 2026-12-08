/* how notes are named: each language's school names by default
   (English C D E, German C D E … H, French do ré mi), or a pick of your own.
   Kept on this device (localStorage ostinato:names); changing it tells
   everyone with a "names:change" event on document. */
import { SYSTEMS as NAMED, noteName } from "../music/names.js";
const KEY = "ostinato:names";
export const SYSTEMS = ["auto", ...NAMED];
const BY_LANG = { en: "letters", de: "german", fr: "solfege" };
export { noteName };

export function names() {
	try {
		const n = localStorage.getItem(KEY);
		return SYSTEMS.includes(n) ? n : "auto";
	} catch (e) {
		return "auto";
	}
}
export function setNames(n) {
	try {
		n === "auto" ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, n);
	} catch (e) {}
	const html = document.documentElement;
	html.dataset.names = systemFor(html.lang, n === "auto" ? "auto" : n);
	document.dispatchEvent(new CustomEvent("names:change", { detail: { names: html.dataset.names } }));
}
/** the system in use for a page language */
export const systemFor = (lang = "en", pick = names()) => (pick === "auto" ? BY_LANG[lang] || "letters" : pick);
