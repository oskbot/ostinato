/*
  <key-shortcuts list></key-shortcuts>

  Lists the page's shortcuts. They're the browser's own: any button or
  link with accesskey="p" is pressed with that letter plus the browser's
  modifier (Alt on Windows and Linux Chrome, Alt+Shift in Firefox,
  Control+Option on a Mac). Plain keys never do anything but play the
  piano, so shortcuts and playing never get in each other's way. Screen
  readers announce accesskey too.

  Attributes:
  - list: show them as a <dl>, key then what it does (the element's
    aria-label, title or text). Kept fresh while it is on screen.
    An element with aria-keyshortcuts="Control+K Meta+K" also shows
    that second way in: "Search · Ctrl+K" (⌘K on a Mac).
*/
import { ui } from "../i18n/index.js";
const mac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const firefox = () => /Firefox\//.test(navigator.userAgent);
/* how this browser wants it pressed */
export const modifier = () => (mac() ? "Ctrl+Option" : firefox() ? "Alt+Shift" : "Alt");
const shown = (el) => (el.checkVisibility ? el.checkVisibility() : !!el.getClientRects().length) || !!el.closest("piano-app");
const label = (el) => el.getAttribute("aria-label") || el.title || el.textContent.trim();
/* a second way in, from aria-keyshortcuts: "Control+K Meta+K" is Ctrl+K (⌘K on a Mac) */
const also = (el) => {
	const keys = (el.getAttribute("aria-keyshortcuts") || "").split(/\s+/).filter(Boolean);
	const k = keys.find((k) => k.startsWith(mac() ? "Meta+" : "Control+"));
	return k ? " · " + k.replace("Meta+", "⌘").replace("Control+", ui("key_ctrl") + "+") : "";
};

export default class KeyShortcuts extends HTMLElement {
	connectedCallback() {
		if (!this.hasAttribute("list")) return;
		this._seen = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && this.render());
		this._seen.observe(this);
		// the labels it lists change language a moment after the page does
		this._onLang ??= () => requestAnimationFrame(() => this.render());
		document.addEventListener("lang:change", this._onLang);
		this.render();
	}
	disconnectedCallback() {
		this._seen?.disconnect();
		document.removeEventListener("lang:change", this._onLang);
	}
	render() {
		const seen = new Set();
		const rows = [];
		for (const el of document.querySelectorAll("[accesskey]")) {
			const key = el.getAttribute("accesskey").toUpperCase();
			const what = label(el);
			if (!what || seen.has(key) || el.disabled || !shown(el)) continue;
			seen.add(key);
			rows.push(`<dt><kbd>${key}</kbd></dt><dd>${(what + also(el)).replace(/</g, "&lt;")}</dd>`);
		}
		this.innerHTML = rows.length ? `<p>${ui("shortcuts_with", { key: modifier() })}</p><dl>${rows.join("")}</dl>` : "";
	}
}
