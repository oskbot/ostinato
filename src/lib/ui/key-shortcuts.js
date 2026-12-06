/*
  <key-shortcuts></key-shortcuts>   (anywhere; one or many, keys are handled once)

  Keyboard shortcuts from the page itself: any button or link with
  aria-keyshortcuts="ArrowRight" (or "?", "Shift+R", "Control+K") is pressed
  when you type that key. The attribute also tells screen readers, so the
  shortcut is written once, on the thing it presses.

  Not while you type in a field, not for keys already taken (defaultPrevented,
  as a focused keyboard does), and not for disabled buttons. The first match in
  the page wins; elements in a closed <dialog> or popover still count.

  Attributes:
  - list: show the shortcuts on the page as a <dl>, key then what it does
    (the element's aria-label, title or text). Kept fresh while it is on screen.
  Events out: shortcut { key, target } on the element it pressed, before the click.
*/
const MODS = ["Control", "Alt", "Meta", "Shift"];
const NAMES = { ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Escape: "Esc", " ": "Space", Control: "Ctrl" };

/* "Shift+R" -> { key: "r", mods: Set(Shift) } */
function parse(combo) {
	const parts = combo.split("+");
	const key = parts.pop() || "+";
	return { key, mods: new Set(parts.filter((p) => MODS.includes(p))) };
}
function matches(e, combo) {
	const { key, mods } = parse(combo);
	if (!!e.ctrlKey !== mods.has("Control") || !!e.altKey !== mods.has("Alt") || !!e.metaKey !== mods.has("Meta")) return false;
	// a printed key already says if Shift was down ("?" is Shift+/)
	if (key.length > 1 && !!e.shiftKey !== mods.has("Shift")) return false;
	return key.length === 1 ? e.key.toLowerCase() === key.toLowerCase() : e.key === key;
}
const typing = (el) => !!el?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable=false])");
const label = (el) => el.getAttribute("aria-label") || el.title || el.textContent.trim();

/* every element with a shortcut, and the shortcuts it has */
const entries = () => [...document.querySelectorAll("[aria-keyshortcuts]")].map((el) => ({ el, combos: el.getAttribute("aria-keyshortcuts").split(/\s+/).filter(Boolean) }));
function onKey(e) {
	if (e.defaultPrevented || e.repeat || typing(e.target)) return;
	for (const { el, combos } of entries()) {
		if (el.disabled || !combos.some((c) => matches(e, c))) continue;
		e.preventDefault();
		el.dispatchEvent(new CustomEvent("shortcut", { bubbles: true, detail: { key: e.key, target: el } }));
		el.click();
		return;
	}
}
let users = 0;

export default class KeyShortcuts extends HTMLElement {
	connectedCallback() {
		if (users++ === 0) document.addEventListener("keydown", onKey);
		if (this.hasAttribute("list")) {
			this._seen = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && this.render());
			this._seen.observe(this);
			this.render();
		}
	}
	disconnectedCallback() {
		if (--users === 0) document.removeEventListener("keydown", onKey);
		this._seen?.disconnect();
	}
	render() {
		const seen = new Set();
		const rows = [];
		for (const { el, combos } of entries()) {
			const what = label(el);
			const keys = combos.map((c) => c.split("+").map((k) => NAMES[k] || k).join("+")).join(" ");
			if (!what || seen.has(keys)) continue;
			seen.add(keys);
			rows.push(`<dt><kbd>${keys}</kbd></dt><dd>${what.replace(/</g, "&lt;")}</dd>`);
		}
		this.innerHTML = rows.length ? `<dl>${rows.join("")}</dl>` : "";
	}
}
