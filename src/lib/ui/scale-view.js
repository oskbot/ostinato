/*
  <scale-view scale="dorian" root="D"></scale-view>

  Shows a scale in a key: its name, its keys (a <key-map>), its notes with
  their degrees, the step pattern, and buttons to hear it and change key.
  Scales come from ../music/scales.js, where a scale is only its steps.

  Attributes: scale (an id: major, dorian, blues, tizita-minor…), root (C, Eb, F#…),
              keys ("1": hide the key picker)
  Events out: notes:play { midi, gap } to hear it on the keyboard dock,
              scale:root { root } when you pick another key (the attribute changes too).
*/
import { buildScale, ROOTS } from "../music/scales.js";
import { ui, named } from "../i18n/index.js";

const STYLE = `
scale-view { display: block; }
scale-view header { display: flex; align-items: baseline; gap: var(--space-2); flex-wrap: wrap; }
scale-view header strong { font-size: 2.2rem; line-height: 1.1; }
scale-view header span { color: var(--color-text-info, gray); }
scale-view key-map { margin: var(--space-4) 0 var(--space-2); }
scale-view ol { display: flex; gap: var(--space-1); padding: 0; margin: var(--space-2) 0; list-style: none; }
scale-view ol li { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; padding: var(--space-2) 0; border-radius: var(--radius, 0.6rem); background: var(--color-bg-2, #eee); }
scale-view ol li b { font-size: 1.1rem; }
scale-view ol li small { font-size: 0.7rem; color: var(--color-text-info, gray); }
scale-view ol[name="pattern"] li { background: none; padding: 0; font-size: 0.75rem; font-weight: 600; color: var(--color-accent, teal); }
scale-view menu { display: flex; gap: var(--space-2); padding: 0; margin: var(--space-3) 0; }
scale-view menu button { flex: 1; min-height: 3rem; font-size: 1rem; font-weight: 600; border: 0; border-radius: var(--radius, 0.6rem); background: var(--color-accent, teal); color: var(--color-on-accent, white); }
scale-view menu button[name="down"] { background: var(--color-bg-2, #eee); color: inherit; }
/* all twelve keys in sight: two rows of six, nothing hidden off the edge */
scale-view fieldset { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); min-inline-size: 0; gap: var(--space-1); padding: 0; margin: var(--space-2) 0 0; border: 0; }
/* At 320 the band is 280px: six full taps fit, six taps plus five gaps don't. */
@container band (width < 16rem) { scale-view fieldset { column-gap: 0; } }
@media (min-width: 40rem) { scale-view fieldset { grid-template-columns: repeat(12, minmax(0, 1fr)); } }
scale-view fieldset legend { padding: 0; margin-bottom: var(--space-1); font-size: 0.8rem; color: var(--color-text-info, gray); }
scale-view fieldset button { min-width: 0; min-height: 2.6rem; border: 0; border-radius: 99rem; background: var(--color-bg-2, #eee); font-weight: 600; color: inherit; }
scale-view fieldset button[aria-pressed="true"] { background: var(--color-text, #222); color: var(--color-bg, white); }
`;

export default class ScaleView extends HTMLElement {
	static get observedAttributes() {
		return ["scale", "root", "keys"];
	}
	connectedCallback() {
		if (!document.getElementById("scale-view-style")) {
			const s = document.createElement("style");
			s.id = "scale-view-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		this.render();
	}
	attributeChangedCallback() {
		this.isConnected && this.render();
	}
	get scale() {
		return buildScale(this.getAttribute("scale") || "major", this.getAttribute("root") || "C");
	}
	render() {
		const s = this.scale;
		if (!s) {
			this.textContent = `Unknown scale "${this.getAttribute("scale")}"`;
			return;
		}
		const notes = [...s.notes, s.notes[0]];
		const picker =
			this.getAttribute("keys") === "1"
				? ""
				: `<fieldset><legend>${ui("key")}</legend>${ROOTS.map((r) => `<button name="root" value="${r}" aria-pressed="${r === s.root}">${named(r)}</button>`).join("")}</fieldset>`;
		this.innerHTML = `
			<header lang="en"><strong>${named(s.root)} ${s.name.toLowerCase()}</strong><span>${s.mood}</span></header>
			${picker}
			<key-map notes="${notes.join(" ")}" play="notes"></key-map>
			<ol name="notes">${s.notes.map((n, i) => `<li><b>${named(n)}</b><small>${s.degrees[i]}</small></li>`).join("")}</ol>
			<ol name="pattern">${s.pattern.map((p) => `<li>${p}</li>`).join("")}</ol>
			<menu>
				<button name="up" shortcut="play">${ui("scale_up")}</button>
				<button name="down">${ui("scale_up_down")}</button>
			</menu>`;
		// a loop this played goes on with the new key or scale, as it was played (up or up and down)
		if (this._down !== undefined) this.play(this._down, true);
		this.querySelector('[name="up"]').onclick = () => this.play(false);
		this.querySelector('[name="down"]').onclick = () => this.play(true);
		this.querySelectorAll('[name="root"]').forEach(
			(b) =>
				(b.onclick = () => {
					this.setAttribute("root", b.value);
					this.dispatchEvent(new CustomEvent("scale:root", { bubbles: true, detail: { root: b.value } }));
				}),
		);
	}
	play(andDown, follow = false) {
		this._down = andDown;
		const m = this.scale.midi;
		const midi = andDown ? [...m, ...m.slice(0, -1).reverse()] : m;
		this.dispatchEvent(new CustomEvent("notes:play", { bubbles: true, detail: { midi, gap: 280, duration: 500, by: (this._by ??= {}), follow } }));
	}
}
