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
    current  a bar index (0-based, into chords/shapes): on a phone, only the shape(s) tagged
             with this bar show; the rest stay in the DOM (a screen reader still gets every
             chord's notes) but out of sight and out of the way, clipped like a visually-hidden
             label, not display:none. A wide screen ignores it and shows every shape.
  Property:  shapes = [{ caption, midi: [..], marks?: [..], own?, bar? }] (own: drawn on its own
             keys, not the shared window; bar: tags it for `current` to pick out. A repeat right
             next to it in the same bar still draws once; a repeat in a later bar draws again,
             so that bar's button still has one of its own), instead of chords
             (the band's own voicings, bass lines, a riff's stabs).
  Events out: notes:play { midi } (from each <key-map>), notes:show { midi }.
*/
import { parseChord } from "../music/chords.js";
import { named } from "../i18n/index.js";
import "./key-map.js";

const STYLE = `
chord-shapes { display: grid; grid-template-columns: repeat(auto-fit, minmax(5.8rem, 1fr)); gap: var(--space-1) var(--space-2); margin: var(--space-2) 0 var(--space-4); }
chord-shapes:empty { display: none; }
chord-shapes key-map { cursor: pointer; }
/* a phone: the Am/F/C/G buttons below already pick the chord (and light the one sounding);
   this shows just that one's shape(s), not every bar's. The others stay for a screen reader:
   visually clipped, not display:none, the way a visually-hidden label would be. */
@container band (width < 50rem) {
	chord-shapes[current] key-map[data-bar]:not([data-current]) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
}
`;
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const LETTERS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export default class ChordShapes extends HTMLElement {
	static get observedAttributes() {
		return ["chords", "current"];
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
	attributeChangedCallback(name) {
		if (!this.isConnected) return;
		name === "current" ? this.updateCurrent() : this.render();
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
		// a repeat right next to it, same bar, collapses as it always did (a held or re-struck
		// chord), but a repeat in a *later* bar keeps its own: that bar's button needs one of
		// its own to show, even when the chord is the same as an earlier bar's
		const list = (this._list = all.filter((s) => {
			if (!s.midi?.length) return false;
			const key = (s.bar != null ? s.bar + ":" : "") + s.caption + s.midi.join();
			return !seen.has(key) && seen.add(key);
		}));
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
				return `<key-map compact data-i="${i}"${s.bar != null ? ` data-bar="${s.bar}"` : ""}${s.step != null ? ` data-step="${s.step}"` : ""} caption="${esc(s.caption)}" notes="${s.midi.join(" ")}" from="${letter}" octaves="${octaves}"${marks.length ? ` labels="none" marks="${esc(marks.join(" "))}"` : ""}></key-map>`;
			})
			.join("");
		this.updateCurrent();
	}
	/*
		which shape(s) show on a phone (CSS does the hiding); a no-op on a wide screen. `current`
		is a bar ("1": that bar's shapes, held or re-struck ones included), or while playing a riff
		with more than one shape in the bar, "1:4" (bar 1, the shape that starts at its step 4;
		a bass row, with no step of its own, still counts as that bar's). If nothing matches the
		exact step (a repeat drew once, under an earlier step), the whole bar shows instead.
	*/
	updateCurrent() {
		const cur = this.getAttribute("current");
		const all = [...this.querySelectorAll("key-map[data-bar]")];
		if (cur == null) return all.forEach((k) => k.removeAttribute("data-current"));
		const [bar, step] = cur.split(":");
		const ofBar = all.filter((k) => k.dataset.bar === bar);
		const exact = step == null ? ofBar : ofBar.filter((k) => k.dataset.step == null || k.dataset.step === step);
		const show = exact.length ? exact : ofBar;
		all.forEach((k) => k.toggleAttribute("data-current", show.includes(k)));
	}
	/* light these keys on the dock until something else lights it (the band starting) */
	light(midi) {
		document.querySelectorAll("piano-note[jam-hint]").forEach((n) => n.removeAttribute("jam-hint"));
		for (const m of midi) document.querySelectorAll(`piano-note[midi="${m}"]`).forEach((n) => n.setAttribute("jam-hint", "now"));
	}
}
