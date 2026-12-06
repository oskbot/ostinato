/*
  <key-shortcuts></key-shortcuts>   (anywhere; one or many, keys are handled once)

  Keyboard shortcuts from the page itself: any button or link with
  aria-keyshortcuts="ArrowRight" (or "?", "Shift+R", "Control+K") is pressed
  when you type that key. The attribute also tells screen readers, so the
  shortcut is written once, on the thing it presses.

  Not while you type in a field, not for keys already taken (defaultPrevented,
  as a focused keyboard does), not for hidden or disabled buttons, not Space
  or Enter on a focused button (they press that one), and not Escape while a
  menu, sheet or card is open (it closes that first). The first match wins.
  Write the space bar as "Space".

  Attributes:
  - list: show the shortcuts on the page as a <dl>, key then what it does
    (the element's aria-label, title or text). Kept fresh while it is on screen.
  Events out: shortcut { key, target } on the element it pressed, before the click.
*/
const MODS = ["Control", "Alt", "Meta", "Shift"];
const KEYS = { Space: " " };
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
	return key.length === 1 ? e.key.toLowerCase() === key.toLowerCase() : e.key === (KEYS[key] || key);
}
/* Space and Enter already press the button or link you're on */
const pressing = (e) => (e.key === " " || e.key === "Enter") && !!e.target?.closest?.("button, a[href], summary, [role=button], label");
/* Escape closes whatever is open on top first: a menu, a sheet, a card */
const somethingOpen = () => !!document.querySelector(":popover-open, dialog[open], details[open]:has(> menu), link-preview[open]");
const shown = (el) => (el.checkVisibility ? el.checkVisibility() : !!el.getClientRects().length);
const typing = (el) => !!el?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable=false])");
const label = (el) => el.getAttribute("aria-label") || el.title || el.textContent.trim();

/* every element with a shortcut, and the shortcuts it has */
const entries = () => [...document.querySelectorAll("[aria-keyshortcuts]")].map((el) => ({ el, combos: el.getAttribute("aria-keyshortcuts").split(/\s+/).filter(Boolean) }));
function onKey(e) {
	if (e.defaultPrevented || e.repeat || typing(e.target) || pressing(e)) return;
	if (e.key === "Escape" && somethingOpen()) return;
	// a key does what you can see: not hidden or disabled things (the dock's own
	// buttons always count), and of several, the one on screen
	const hits = entries().filter(({ el, combos }) => !el.disabled && combos.some((c) => matches(e, c)) && (shown(el) || el.closest("piano-app")));
	const onScreen = (el) => {
		const r = el.getBoundingClientRect();
		return r.bottom > 0 && r.top < innerHeight;
	};
	for (const { el } of [hits.find(({ el }) => onScreen(el)) || hits[0]].filter(Boolean)) {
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
