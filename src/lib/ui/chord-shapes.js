/*
  <chord-shapes chords="Am F C G"></chord-shapes>

  What a step asks of your hands, all together before you play: each chord
  (or note set) as a small picture of keys with its name, in the order you'll
  play them. Tap one to hear it; its keys stay lit on the dock until you tap
  another, so you can find and try it there. <jam-band> shows one of these
  above its Play, made from its own chords or riff; a lesson with a loop and
  no band declares one.

  Attributes:
    chords   chord symbols in order, space separated ("Am F C G") or JSON;
             each drawn as the band voices it. A repeat is drawn once.
  Property:  shapes = [{ caption, midi: [..], marks?: [..], own? }] (own: drawn on its own keys, not the shared window), instead of chords
             (the band's own voicings, bass lines, a riff's stabs).
  Events out: notes:play { midi } (from each <key-map>), notes:show { midi }.
*/
import { parseChord } from "../music/chords.js";
import { named } from "../i18n/index.js";
import "./key-map.js";

const STYLE = `
chord-shapes { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 6.5rem), 1fr)); gap: 0.3rem 0.6rem; margin: 0.4rem 0 1rem; }
chord-shapes:empty { display: none; }
chord-shapes key-map { cursor: pointer; }
`;
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const LETTERS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export default class ChordShapes extends HTMLElement {
	static get observedAttributes() {
		return ["chords"];
	}
	connectedCallback() {
		// shapes given before this element was defined sit on it as a plain property: take them
		if (Object.prototype.hasOwnProperty.call(this, "shapes")) {
			const v = this.shapes;
			delete this.shapes;
			this._shapes = v;
		}
		if (!document.getElementById("chord-shapes-style")) {
			const s = document.createElement("style");
			s.id = "chord-shapes-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		if (!this._onClick) {
			// a tapped shape stays lit on the dock, to find and try
			this._onClick = (e) => {
				const map = e.target.closest("key-map");
				const shape = map && this._list?.[Number(map.dataset.i)];
				if (!shape) return;
				this.light(shape.midi);
				this.dispatchEvent(new CustomEvent("notes:show", { bubbles: true, detail: { midi: shape.midi } }));
			};
			this.addEventListener("click", this._onClick);
		}
		this.render();
	}
	attributeChangedCallback() {
		this.isConnected && this.render();
	}
	set shapes(list) {
		this._shapes = list;
		this.isConnected && this.render();
	}
	get shapes() {
		return this._list || [];
	}
	fromChords() {
		const text = (this.getAttribute("chords") || "").trim();
		let symbols = [];
		try {
			symbols = text.startsWith("[") ? JSON.parse(text) : text.split(/\s+/);
		} catch (e) {}
		return symbols
			.map((s) => parseChord(s))
			.filter(Boolean)
			.map((c) => ({ caption: named(c.symbol), midi: c.voicing, marks: c.voicing.map((m) => c.notes[c.sharps.indexOf(LETTERS[m % 12])] || LETTERS[m % 12]) }));
	}
	render() {
		const all = this._shapes || this.fromChords();
		const seen = new Set();
		const list = (this._list = all.filter((s) => s.midi?.length && !seen.has(s.caption + s.midi.join()) && seen.add(s.caption + s.midi.join())));
		if (!list.length) return void (this.innerHTML = "");
		// every picture starts on the same white key and spans the same keys, so hands compare
		// (a shape marked own, like a bass line under the chords, gets a window of its own)
		const windowOf = (shapes) => {
			const all = shapes.flatMap((s) => s.midi);
			if (!all.length) return null;
			let from = Math.min(...all);
			while (!WHITE.includes(from % 12)) from--;
			return { letter: LETTERS[from % 12], octaves: Math.max(1, Math.ceil((Math.max(...all) + 1 - from) / 12)) };
		};
		const shared = windowOf(list.filter((s) => !s.own));
		this.innerHTML = list
			.map((s, i) => {
				const { letter, octaves } = s.own ? windowOf([s]) : shared;
				const marks = (s.marks || []).map((m) => String(m).replace(/b/g, "♭").replace(/#/g, "♯").replace(/\s/g, ""));
				return `<key-map compact data-i="${i}" caption="${esc(s.caption)}" notes="${s.midi.join(" ")}" from="${letter}" octaves="${octaves}"${marks.length ? ` labels="none" marks="${esc(marks.join(" "))}"` : ""}></key-map>`;
			})
			.join("");
	}
	/* light these keys on the dock until something else lights it (the band starting) */
	light(midi) {
		document.querySelectorAll("piano-note[jam-hint]").forEach((n) => n.removeAttribute("jam-hint"));
		for (const m of midi) document.querySelectorAll(`piano-note[midi="${m}"]`).forEach((n) => n.setAttribute("jam-hint", "now"));
	}
}
