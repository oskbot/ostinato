import { icon } from "./icons.js";
import { ui } from "../i18n/index.js";

/*
  <loop-toggle notes="57 60 64" gap="0" label="A minor"></loop-toggle>

  ↻ beside a Play: every playable sound can loop. A 44px toggle named
  "Loop: A minor"; pressed, the keys at the bottom repeat the sound at the
  bar's tempo (notes:play with loop: true), lit while it runs. It stops from
  here or from the bar's stop. Another sound taking the loop over unlights it.

  Attributes:
    notes     midi numbers, low to high
    gap       ms between notes (0: together, the default)
    duration  ms each sounds (default 1400)
    label     what loops, for its name and the bar's stop
    program   a General MIDI sound for it (33: a bass), instead of the keys' own
  Reflects: on (looping).
  Properties: notes (the midi array), for an element that builds it itself.
*/
let starting = null; // the toggle whose loop is starting
let owner = null; // the toggle whose loop runs
const all = new Set();
const paint = () => all.forEach((t) => t.show());
if (typeof document !== "undefined") {
	document.addEventListener("loop:start", () => ((owner = starting), (starting = null), paint()));
	document.addEventListener("loop:stop", () => ((owner = null), paint()));
}

export default class LoopToggle extends HTMLElement {
	static get observedAttributes() {
		return ["label"];
	}
	connectedCallback() {
		all.add(this);
		if (!this.$b) {
			this.innerHTML = `<button type="button" aria-pressed="false">${icon("repeat")}</button>`;
			this.$b = this.querySelector("button");
			this.$b.addEventListener("click", () => this.toggle());
			this._lang = () => this.show();
			document.addEventListener("lang:change", this._lang);
		}
		this.show();
	}
	disconnectedCallback() {
		all.delete(this);
		if (owner === this) owner = null;
	}
	attributeChangedCallback() {
		this.$b && this.show();
	}
	get notes() {
		return this._notes || (this.getAttribute("notes") || "").split(/[\s,]+/).map(Number).filter(Number.isFinite);
	}
	set notes(midi) {
		this._notes = midi;
	}
	toggle() {
		if (owner === this) return void document.dispatchEvent(new CustomEvent("notes:stop"));
		const midi = this.notes;
		if (!midi.length) return;
		starting = this;
		const label = this.getAttribute("label") || undefined;
		const program = this.hasAttribute("program") ? Number(this.getAttribute("program")) : undefined;
		document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi, gap: Number(this.getAttribute("gap")) || 0, duration: Number(this.getAttribute("duration")) || 1400, loop: true, label, program } }));
		if (starting === this) starting = null; // no keys to loop on
	}
	show() {
		const on = owner === this;
		this.toggleAttribute("on", on);
		this.$b.setAttribute("aria-pressed", String(on));
		const label = this.getAttribute("label");
		const s = label ? ui("loop_name", { name: label }) : ui("loop");
		this.$b.setAttribute("aria-label", s);
		this.$b.title = s;
	}
}
