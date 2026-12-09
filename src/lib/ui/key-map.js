/*
  <key-map notes="C E G" marks="1 3 5"></key-map>

  A picture of some piano keys with notes marked: for showing, not for
  playing (that's <piano-layout>). Tap it to hear the marked notes.

  Attributes:
    notes    note names to mark, low to high: "C E G", "A C E", "C Eb G", "G B D F".
             Each one is the next key up with that name, so "G B D F" climbs.
             A midi number is that exact key: "52 60 67" (a voicing as played).
    marks    words under the marked keys, one per note: "1 3 5" (fingers),
             "root 3rd 5th"; "_" leaves one blank
    from     the first key shown (default: the C at or below the first note)
    octaves  how many octaves to draw (default: as many as the notes need)
    labels   which white keys show their name: "marked" (default), "all", "none"
    view     "keys" (default): drawn keys
             "text": the same, as plain text you can copy into notes
             "names": just the marked notes, in a row
    play     "chord" (default), "notes" one by one, or "none"
    loop     "off": no ↻ of its own (its page has one beside its Play)
    caption  a name above the keys: "Am7", "Left hand"
    compact  smaller keys, for a set of shapes side by side (<chord-shapes>)
    plain    marked keys keep their own colour: for pointing at keys with words, not lighting them
    names    how notes are written: letters, german (H, Cis), solfege (do ré mi);
             default: the page's choice, html[data-names], kept in step on names:change
  Events out: notes:play { midi, gap }, on tap.
  Every playable one (play not "none", not compact) carries a <loop-toggle> in its
  top-right corner, over the keys, so the picture is no taller.
*/
import "./loop-toggle.js";
import { NAMES, pretty } from "../music/chords.js";
import { pcOf as pc } from "../music/scales.js";
import { noteName } from "../music/names.js";

const BLACK = [1, 3, 6, 8, 10];

const STYLE = `
key-map { display: block; margin: 1.2rem 0; max-width: 32rem; }
key-map[play]:not([play="none"]), key-map:not([play]) { cursor: pointer; }
key-map key-row { display: flex; position: relative; height: 6rem; }
key-map key-row[marks] { margin-bottom: 1.4rem; }
key-map key-cap { flex: 1; position: relative; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; padding-bottom: 0.3rem; border: 1px solid #0002; border-radius: 0 0 0.35rem 0.35rem; background: var(--color-note-white, white); color: var(--color-note-black, #222); font-size: 0.75rem; color: var(--color-text-info, gray); }
key-map key-cap[black] { position: absolute; top: 0; height: 60%; background: var(--color-note-black, #222); color: var(--color-note-white, white); z-index: 1; border: 0; padding-bottom: 0.2rem; }
key-map key-cap[on] { background: var(--color-hint, gold); color: inherit; font-weight: 700; }
key-map key-cap[black][on] { background: var(--color-hint-deep, orange); }
key-map[plain] key-cap[on] { background: var(--color-note-white, white); font-weight: inherit; }
key-map[plain] key-cap[black][on] { background: var(--color-note-black, #222); }
key-map key-cap small { position: absolute; top: calc(100% + 0.2rem); font-weight: 600; color: var(--color-accent, teal); white-space: nowrap; }
key-map key-cap[black] small { top: calc(100% / 0.6 + 0.2rem); }
key-map[playing] key-cap[on] { filter: brightness(1.08); }
key-map key-caption { display: block; margin-bottom: 0.25rem; font-weight: 700; }
key-map[compact] { margin: 0; }
key-map[compact] key-row { height: 3.2rem; }
key-map[compact] key-row[marks] { margin-bottom: 1.1rem; }
key-map[compact] key-cap { font-size: 0.65rem; padding-bottom: 0.15rem; }
key-map[compact] key-caption { font-size: 0.9rem; margin-bottom: 0.15rem; }
key-map pre { margin: 0; }
key-map ol { display: flex; flex-wrap: wrap; gap: 0.4rem; padding: 0; margin: 0; list-style: none; }
key-map ol li { display: flex; flex-direction: column; align-items: center; min-width: 2.6rem; padding: 0.3rem 0.5rem; border-radius: var(--radius, 0.6rem); background: var(--color-hint, gold); font-weight: 700; }
key-map ol li small { font-weight: normal; font-size: 0.7rem; }
key-map:has(> loop-toggle) { position: relative; }
key-map > loop-toggle { position: absolute; top: 0; right: 0; z-index: 2; }
`;

export default class KeyMap extends HTMLElement {
	static get observedAttributes() {
		return ["notes", "marks", "from", "octaves", "labels", "view", "names", "caption", "loop", "play"];
	}
	connectedCallback() {
		if (!document.getElementById("key-map-style")) {
			const s = document.createElement("style");
			s.id = "key-map-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		if (!this._onClick) {
			this._onClick = (e) => !e.target.closest("loop-toggle") && this.play();
			this.addEventListener("click", this._onClick);
		}
		if (!this._onNames) {
			this._onNames = () => !this.hasAttribute("names") && this.render();
			document.addEventListener("names:change", this._onNames);
		}
		this.render();
	}
	disconnectedCallback() {
		document.removeEventListener("names:change", this._onNames);
		this._onNames = null;
	}
	attributeChangedCallback() {
		this.isConnected && this.render();
	}

	/* the marked notes as midi, climbing from around middle C */
	get midi() {
		let prev = null;
		return this.names.map((n, i) => (prev = this._exact[i] ?? (prev === null ? 60 + pc(n) : prev + ((pc(n) - (prev % 12) + 12) % 12 || 12))));
	}
	/* the notes as names; a midi number (52) is that exact key, named by its sharp */
	get names() {
		const tokens = (this.getAttribute("notes") || "").split(/\s+/).filter((n) => /^\d+$/.test(n) || pc(n) >= 0);
		this._exact = tokens.map((n) => (/^\d+$/.test(n) ? Number(n) : undefined));
		return tokens.map((n) => (/^\d+$/.test(n) ? NAMES[Number(n) % 12] : n));
	}
	get range() {
		const midi = this.midi;
		const first = midi[0] ?? 60;
		const start = this.hasAttribute("from") ? pc(this.getAttribute("from")) : 0;
		const from = first - ((first - start + 12) % 12);
		const top = midi.length ? Math.max(...midi) : from;
		const octaves = Number(this.getAttribute("octaves")) || Math.max(1, Math.ceil((top - from) / 12));
		let to = from + octaves * 12;
		// a scale ending on its root an octave up: show just that one key more
		if (top >= to) to = top + 1;
		return { from, to };
	}
	render() {
		const view = this.getAttribute("view") || "keys";
		const midi = this.midi;
		const names = this.names;
		const marks = (this.getAttribute("marks") || "").split(/\s+/).filter(Boolean).map((m) => (m === "_" ? "" : m));
		const labels = this.getAttribute("labels") || "marked";
		const { from, to } = this.range;
		const markOf = (m) => marks[midi.indexOf(m)] || "";
		const system = this.getAttribute("names") || document.documentElement.dataset.names || "letters";
		const nameOf = (m) => noteName(midi.includes(m) ? names[midi.indexOf(m)] : NAMES[m % 12], system);
		const caption = this.getAttribute("caption");
		const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
		const head = caption ? `<key-caption>${esc(caption)}</key-caption>` : "";
		const said = (caption ? caption + ": " : "") + names.map((n) => noteName(n, system)).join(", ");
		// with a loop button inside, the picture itself is the image, not the whole element
		const how = this.getAttribute("play") || "chord";
		const loops = how !== "none" && this.getAttribute("loop") !== "off" && !this.hasAttribute("compact") && view !== "text" && midi.length > 0;
		if (loops) {
			this.removeAttribute("role");
			this.removeAttribute("aria-label");
			this.$loop ??= document.createElement("loop-toggle");
			this.$loop.setAttribute("notes", midi.join(" "));
			this.$loop.setAttribute("gap", how === "notes" ? "350" : "0");
			this.$loop.setAttribute("label", caption || names.map((n) => noteName(n, system)).join(" "));
		} else {
			this.setAttribute("aria-label", said);
			this.setAttribute("role", "img");
		}
		const done = () => {
			if (!loops) return;
			const pic = this.querySelector("key-row, ol");
			pic?.setAttribute("role", "img");
			pic?.setAttribute("aria-label", said);
			this.append(this.$loop);
		};

		if (view === "names") {
			this.innerHTML = `${head}<ol>${midi.map((m) => `<li>${nameOf(m)}${markOf(m) ? `<small>${markOf(m)}</small>` : ""}</li>`).join("")}</ol>`;
			return done();
		}
		if (view === "text") {
			// |C|D|E|: a white key is a letter, a black key sits on the bar after it
			let keys = "|";
			const top = [], under = [];
			for (let m = from; m < to; m++) {
				const on = midi.includes(m);
				if (BLACK.includes(m % 12)) {
					top[keys.length - 1] = on ? "▼" : "▌";
					if (on) under[keys.length - 1] = "^";
					continue;
				}
				if (on) under[keys.length] = "^";
				keys += NAMES[m % 12] + "|";
			}
			const line = (arr) => Array.from({ length: keys.length }, (_, i) => arr[i] || " ").join("").trimEnd();
			const marked = midi.map((m) => nameOf(m) + (markOf(m) ? ` (${markOf(m)})` : "")).join("  ");
			this.innerHTML = `${head}<pre>${line(top)}\n${keys}\n${line(under)}\n${marked}</pre>`;
			return;
		}
		const caps = [];
		let whites = 0;
		for (let m = from; m < to; m++) {
			const on = midi.includes(m);
			const black = BLACK.includes(m % 12);
			const label = black ? "" : labels === "all" || (labels === "marked" && on) ? nameOf(m) : "";
			const mark = on && markOf(m) ? `<small>${markOf(m)}</small>` : "";
			if (black) caps.push(`<key-cap black ${on ? "on" : ""} style="left: calc(100% / var(--whites) * (${whites} - 0.3)); width: calc(100% / var(--whites) * 0.6)">${on && labels !== "none" ? `<span>${nameOf(m)}</span>` : ""}${mark}</key-cap>`);
			else (whites++, caps.push(`<key-cap ${on ? "on" : ""}>${label}${mark}</key-cap>`));
		}
		this.innerHTML = `${head}<key-row style="--whites: ${whites}" ${marks.length ? "marks" : ""}>${caps.join("")}</key-row>`;
		done();
	}
	play() {
		const how = this.getAttribute("play") || "chord";
		if (how === "none" || !this.midi.length) return;
		this.toggleAttribute("playing", true);
		setTimeout(() => this.removeAttribute("playing"), 600);
		this.dispatchEvent(new CustomEvent("notes:play", { bubbles: true, detail: { midi: this.midi, gap: how === "notes" ? 350 : 0 } }));
	}
}
