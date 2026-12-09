/*
  <key-shortcuts list></key-shortcuts>

  The page's shortcuts, read off src/lib/ui/shortcuts.js: an element never
  carries a key itself, only shortcut="action-id". On connect (once per
  page, wherever this sits) it writes the registry's key onto every
  [shortcut] element as accesskey (a plain letter or , . : the browser
  presses it with its own modifier, nothing else to do) and/or
  aria-keyshortcuts (anything else: an arrow, a Ctrl/Meta combo). Screen
  readers announce both. It also dispatches the aria-keyshortcuts ones
  itself, since the browser has no native mechanism for them: on a match it
  clicks the element, unless a field, a select, a range, an open
  dialog/popover (someone else's to keep), or anyone who already handled
  the key (tone-shift, a selected piano-roll note: they call
  preventDefault) owns it instead.

  Attributes:
  - list: show them as a <dl>, key then what it does (the element's
    aria-label, title or text). Kept fresh while it is on screen, and only
    for what's actually on the page right now.
*/
import { ui } from "../i18n/index.js";
import { SHORTCUTS, isAccesskey } from "./shortcuts.js";

const mac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const firefox = () => /Firefox\//.test(navigator.userAgent);
/* how this browser wants an accesskey pressed */
export const modifier = () => (mac() ? "Ctrl+Option" : firefox() ? "Alt+Shift" : "Alt");
const shown = (el) => (el.checkVisibility ? el.checkVisibility() : !!el.getClientRects().length) || !!el.closest("piano-app");
const label = (el) => el.getAttribute("aria-label") || el.title || el.textContent.trim();
const fmt = (combo) =>
	combo
		.replace("Meta+", "⌘")
		.replace("Control+", ui("key_ctrl") + "+")
		.replace("Shift+", "⇧")
		.replace("ArrowLeft", "←")
		.replace("ArrowRight", "→")
		.replace("ArrowUp", "↑")
		.replace("ArrowDown", "↓");
/* this browser's own way in, when a combo offers a choice (Ctrl vs ⌘) */
const pick = (combos) => combos.find((k) => k.startsWith(mac() ? "Meta+" : "Control+")) || combos[0];

/* write the registry's key onto a [shortcut] element, once; a page that already set one by hand keeps it */
function tagOne(el) {
	const combos = SHORTCUTS[el.getAttribute("shortcut")];
	if (!combos) return;
	const key = combos.find(isAccesskey);
	const rest = combos.filter((k) => !isAccesskey(k));
	if (key && !el.hasAttribute("accesskey")) el.setAttribute("accesskey", key);
	if (rest.length && !el.hasAttribute("aria-keyshortcuts")) el.setAttribute("aria-keyshortcuts", rest.join(" "));
}
function tag(root) {
	if (root.hasAttribute?.("shortcut")) tagOne(root);
	root.querySelectorAll?.("[shortcut]").forEach(tagOne);
}
// a letter's case in e.key depends on Shift; aria-keyshortcuts spells it uppercase, so match that way
const comboOf = (e) => (e.ctrlKey ? "Control+" : "") + (e.metaKey ? "Meta+" : "") + (e.shiftKey ? "Shift+" : "") + (e.key.length === 1 ? e.key.toUpperCase() : e.key);
/* an aria-keyshortcuts combo with no native mechanism: find the element it belongs to and press it */
function dispatch(e) {
	if (e.altKey || e.defaultPrevented) return;
	const combo = comboOf(e);
	const el = [...document.querySelectorAll("[aria-keyshortcuts]")].find((el) => el.getAttribute("aria-keyshortcuts").split(/\s+/).includes(combo));
	if (!el || el.disabled || !shown(el)) return;
	// Ctrl/⌘ already can't collide with typing, so it still works in a field; a bare arrow must not steal the cursor
	if (!(e.ctrlKey || e.metaKey) && e.target.closest?.("input, textarea, select, [contenteditable]")) return;
	// an arrow is an open dialog's or popover's own, unless it's the one the arrow presses
	if (/Arrow/.test(combo) && document.querySelector("dialog[open], :popover-open") && !el.closest("dialog[open], [popover]:popover-open")) return;
	el.click();
	e.preventDefault();
}

export default class KeyShortcuts extends HTMLElement {
	connectedCallback() {
		tag(document);
		this._tagObs = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && tag(n))));
		this._tagObs.observe(document.body, { subtree: true, childList: true });
		this._onKey = (e) => dispatch(e);
		document.addEventListener("keydown", this._onKey);
		if (!this.hasAttribute("list")) return;
		this._seen = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && this.render());
		this._seen.observe(this);
		// the labels it lists change language a moment after the page does
		this._onLang ??= () => requestAnimationFrame(() => this.render());
		document.addEventListener("lang:change", this._onLang);
		this.render();
	}
	disconnectedCallback() {
		this._tagObs?.disconnect();
		document.removeEventListener("keydown", this._onKey);
		this._seen?.disconnect();
		document.removeEventListener("lang:change", this._onLang);
	}
	render() {
		const lettered = [];
		const other = [];
		const seen = new Set();
		for (const el of document.querySelectorAll("[accesskey], [aria-keyshortcuts]")) {
			const what = label(el);
			if (!what || el.disabled || !shown(el)) continue;
			const ak = el.getAttribute("accesskey");
			const rest = (el.getAttribute("aria-keyshortcuts") || "").split(/\s+/).filter(Boolean);
			const main = ak ? ak.toUpperCase() : fmt(pick(rest));
			if (seen.has(main)) continue;
			seen.add(main);
			const also = ak && rest.length ? " · " + fmt(pick(rest)) : "";
			const row = `<dt><kbd>${main}</kbd></dt><dd>${(what + also).replace(/</g, "&lt;")}</dd>`;
			(ak ? lettered : other).push(row);
		}
		this.innerHTML = [
			other.length && `<p>${ui("shortcuts_anywhere")}</p><dl>${other.join("")}</dl>`,
			lettered.length && `<p>${ui("shortcuts_with", { key: modifier() })}</p><dl>${lettered.join("")}</dl>`,
		]
			.filter(Boolean)
			.join("");
	}
}
