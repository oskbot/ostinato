/*
  <note-view notes="A C E" view="staff"></note-view>
  <note-view notes="38@0+4 41@4+4 45@8+4 42@12+4" chord="Dm7" clef="bass" view="chord"></note-view>

  Notes written down, in the view you pick:
    names  English note names: A C E            (default)
    midi   MIDI note numbers: 57 60 64
    chord  jazz chord symbols: Am, Cmaj7; single notes as degrees of the chord: Dm7: 1 · ♭3 · 5
    staff  on a five-line staff, drawn as SVG: clef, ledger lines, sharps and flats, note values

  Attributes:
    notes  note names ("C E G", one chord, climbing from middle C; "C4 Bb3" with octaves),
           midi numbers ("60 64 67"), or timed notes, 16 steps a bar: "midi@step+len" words
           ("38@0+4 41@4+4", a walking bass in quarters) or JSON [{ step, len, midi }]
    chord  a chord symbol: spells the notes (Bb in Gm) and gives the degrees
    clef   "treble", "bass", or left out to pick from the notes
    steps  steps in the bar (default 16)
    view   names | midi | chord | staff; left out, it follows the app-wide
           "how notes are written" setting (store/notation.js), live
*/
import { parseChord, pretty } from "../music/chords.js";
import { parseTimed, describe, staffLayout } from "../music/notation.js";
import { notation } from "../store/notation.js";
import { ui } from "../i18n/index.js";

const STYLE = `
note-view { display: block; min-width: 0; font-weight: 600; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
note-view svg { display: block; width: 100%; max-width: 28rem; height: auto; color: var(--color-text, black); }
`;

/* drawing units: lines 8 apart, top line at y 24 */
const G = 8, TOP = 24, W = 280, LEFT = 40, RIGHT = 10;
const y = (pos) => TOP + (8 - pos) * (G / 2);

const TREBLE = `<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
	<path d="M18 ${TOP + 46} C18 ${TOP + 50} 11 ${TOP + 50} 11 ${TOP + 45} C11 ${TOP + 42} 15 ${TOP + 42} 15.5 ${TOP + 45}"/>
	<path d="M18 ${TOP + 46} L15 ${TOP - 6} C15 ${TOP - 12} 23 ${TOP - 12} 22 ${TOP - 3} C21 ${TOP + 4} 8 ${TOP + 12} 8 ${TOP + 22} C8 ${TOP + 30} 14 ${TOP + 34} 20 ${TOP + 33} C26 ${TOP + 32} 28 ${TOP + 24} 23 ${TOP + 20} C19 ${TOP + 17} 13 ${TOP + 20} 14 ${TOP + 25} C15 ${TOP + 28} 18 ${TOP + 28} 19 ${TOP + 27}"/>
</g>`;
const BASS = `<g fill="currentColor">
	<circle cx="10" cy="${TOP + 8}" r="3"/>
	<path d="M8 ${TOP + 7} C8 ${TOP - 2} 26 ${TOP - 3} 26 ${TOP + 10} C26 ${TOP + 20} 17 ${TOP + 28} 7 ${TOP + 31} C15 ${TOP + 26} 22 ${TOP + 20} 22 ${TOP + 10} C22 ${TOP + 2} 13 ${TOP + 1} 11 ${TOP + 6} Z"/>
	<circle cx="31" cy="${TOP + 4}" r="1.6"/><circle cx="31" cy="${TOP + 12}" r="1.6"/>
</g>`;

const sharp = (x, cy) => `<g stroke="currentColor"><path d="M${x - 1.6} ${cy - 7} v14 M${x + 1.6} ${cy - 8} v14" stroke-width="1"/><path d="M${x - 3.5} ${cy - 1.5} l7 -2 M${x - 3.5} ${cy + 3} l7 -2" stroke-width="2"/></g>`;
const flat = (x, cy) => `<path d="M${x - 2} ${cy - 10} V${cy + 3} C${x + 4} ${cy} ${x + 4} ${cy - 5} ${x - 2} ${cy - 2}" fill="none" stroke="currentColor" stroke-width="1.3"/>`;
const accidental = (acc, x, cy) => (acc > 0 ? sharp(x, cy) : acc < 0 ? flat(x, cy) : "");

const head = (x, cy, kind) => {
	if (kind === "whole") return `<ellipse cx="${x}" cy="${cy}" rx="5.4" ry="3.6" fill="none" stroke="currentColor" stroke-width="2.2" transform="rotate(-15 ${x} ${cy})"/>`;
	if (kind === "half") return `<ellipse cx="${x}" cy="${cy}" rx="4.6" ry="3.2" fill="none" stroke="currentColor" stroke-width="1.5" transform="rotate(-25 ${x} ${cy})"/>`;
	return `<ellipse cx="${x}" cy="${cy}" rx="4.8" ry="3.4" fill="currentColor" transform="rotate(-25 ${x} ${cy})"/>`;
};

/* timed notes -> svg of one bar */
export const staffSvg = (events, { clef, chord, steps = 16 } = {}) => {
	const layout = staffLayout(events, { clef, chord });
	const heads = layout.moments.flatMap((m) => m.heads.map((h) => h.pos));
	const lo = Math.min(-2, ...heads, ...layout.moments.map((m) => (m.up ? 0 : Math.min(...m.heads.map((h) => h.pos)) - 7)));
	const hi = Math.max(10, ...heads, ...layout.moments.map((m) => (m.up ? Math.max(...m.heads.map((h) => h.pos)) + 7 : 8)));
	const top = Math.min(y(hi) - 6, TOP - 14), bottom = Math.max(y(lo) + 6, layout.clef === "treble" ? TOP + 52 : TOP + 36);
	const span = W - LEFT - RIGHT;
	// one moment alone (a chord) sits in the middle; else by its step
	const xOf = (step) => (layout.moments.length === 1 && step === 0 ? LEFT + span / 2 - 6 : LEFT + 8 + (step / steps) * span);
	const parts = [];
	for (let p = 0; p <= 8; p += 2) parts.push(`<path d="M2 ${y(p)} H${W - 2}" stroke="currentColor" stroke-width="0.9" opacity="0.7"/>`);
	parts.push(`<path d="M${W - 2} ${y(8)} V${y(0)}" stroke="currentColor" stroke-width="1.2"/>`);
	// faint beat marks, so the time is readable
	if (layout.moments.length > 1) for (let b = 1; b < steps / 4; b++) parts.push(`<path d="M${LEFT + 2 + ((b * 4) / steps) * span} ${y(0) + 5} v3" stroke="currentColor" opacity="0.35"/>`);
	parts.push(layout.clef === "bass" ? BASS : TREBLE);
	for (const m of layout.moments) {
		const x = xOf(m.step);
		const v = m.value;
		for (const l of m.ledgers) parts.push(`<path d="M${x - 8} ${y(l)} H${x + 8 + (m.heads.some((h) => h.side) ? 9.6 : 0)}" stroke="currentColor" stroke-width="1"/>`);
		// accidentals step left when two would collide
		let accX = x - 12;
		[...m.heads].reverse().forEach((h, i, arr) => {
			if (!h.acc) return;
			const prev = arr.slice(0, i).find((p) => p.acc);
			parts.push(accidental(h.acc, prev && prev.pos - h.pos < 6 ? (accX -= 8) : accX, y(h.pos)));
		});
		for (const h of m.heads) {
			const hx = x + h.side * 9.6;
			parts.push(head(hx, y(h.pos), v.head));
			if (v.dot) parts.push(`<circle cx="${x + (m.heads.some((k) => k.side) ? 9.6 : 0) + 9}" cy="${y(h.pos) - (h.pos % 2 === 0 ? 2 : 0)}" r="1.4" fill="currentColor"/>`);
		}
		if (v.stem) {
			const ys = m.heads.map((h) => y(h.pos));
			const sx = m.up ? x + 4.4 : x - 4.4;
			const tip = m.up ? Math.min(...ys) - 26 : Math.max(...ys) + 26;
			const from = m.up ? Math.max(...ys) : Math.min(...ys);
			parts.push(`<path d="M${sx} ${from} V${tip}" stroke="currentColor" stroke-width="1.3"/>`);
			for (let f = 0; f < v.flags; f++) {
				const fy = tip + (m.up ? f * 6 : -f * 6);
				parts.push(m.up ? `<path d="M${sx} ${fy} c1 6 9 8 6 16" fill="none" stroke="currentColor" stroke-width="1.8"/>` : `<path d="M${sx} ${fy} c1 -6 9 -8 6 -16" fill="none" stroke="currentColor" stroke-width="1.8"/>`);
			}
		}
	}
	const label = layout.moments.map((m) => m.heads.map((h) => pretty(h.name)).join(" ")).join(", ");
	return `<svg viewBox="0 ${top} ${W} ${bottom - top}" role="img" aria-label="${ui(layout.clef === "bass" ? "clef_bass" : "clef_treble", { notes: label })}">${parts.join("")}</svg>`;
};

export default class NoteView extends HTMLElement {
	static get observedAttributes() {
		return ["notes", "chord", "clef", "steps", "view"];
	}
	connectedCallback() {
		if (!document.getElementById("note-view-style")) {
			const s = document.createElement("style");
			s.id = "note-view-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		if (!this._onNotation) {
			this._onNotation = () => !this.hasAttribute("view") && this.render();
			document.addEventListener("notation:change", this._onNotation);
		}
		this.render();
	}
	disconnectedCallback() {
		document.removeEventListener("notation:change", this._onNotation);
		this._onNotation = null;
	}
	attributeChangedCallback(name, before, after) {
		if (this.isConnected && before !== after) this.render();
	}
	get events() {
		return parseTimed(this.getAttribute("notes"), Number(this.getAttribute("steps")) || 16);
	}
	render() {
		const events = this.events;
		const chord = parseChord(this.getAttribute("chord")) || undefined;
		const view = this.getAttribute("view") || notation();
		if (!events.length) {
			this.innerHTML = "";
			return;
		}
		if (view === "staff") {
			this.innerHTML = staffSvg(events, { clef: this.getAttribute("clef") || undefined, chord, steps: Number(this.getAttribute("steps")) || 16 });
			return;
		}
		this.textContent = describe(events, view, chord);
	}
}
