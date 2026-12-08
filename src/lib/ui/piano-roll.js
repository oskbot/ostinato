/*
  <piano-roll notes="45@0+6 45@8+6 41@14+2" chord="Am" step="3"></piano-roll>

  One bar of notes as a piano roll: time runs left to right in steps,
  pitch bottom to top. Folded, like in a DAW: only the pitches that
  play get a row, so it stays small on a phone.

  Attributes:
    notes  "midi@step+len" words, 16 steps to a bar: "45@0+6 45@8+6 41@14+2"; or JSON [{ step, len, midi, level? }]
    steps  steps in the bar (default 16)
    step   the step playing now: a playhead, and the notes sounding are lit
    chord  a chord symbol, to spell the notes (Bb, not A#) and give degrees
    view   how notes are labelled: "names" (default), "midi", "chord" (degrees: 1 ♭3 5)
*/
import { parseChord, pretty } from "../music/chords.js";
import { spell, degree, parseTimed, formatTimed } from "../music/notation.js";
import { ui } from "../i18n/index.js";

const BLACK = [1, 3, 6, 8, 10];

const STYLE = `
piano-roll { display: grid; grid-template-columns: 2.6rem repeat(var(--steps, 16), minmax(0, 1fr)); grid-auto-rows: 1.5rem; row-gap: 1px; position: relative; padding: 2px 0; border-radius: 0.35rem; background: var(--color-bg, #f4f4f4); font-size: 0.75rem; }
piano-roll roll-key { grid-column: 1; display: flex; align-items: center; padding-left: 0.3rem; color: var(--color-text-info, gray); font-variant-numeric: tabular-nums; }
piano-roll roll-lane { grid-column: 2 / -1; background: repeating-linear-gradient(to right, #0000 0, #0000 calc(400% / var(--steps, 16) - 1px), #0002 calc(400% / var(--steps, 16) - 1px), #0002 calc(400% / var(--steps, 16))); }
piano-roll roll-lane[black] { background-color: #0000000a; }
piano-roll roll-note { z-index: 1; display: flex; align-items: center; min-width: 0; overflow: hidden; margin-right: 2px; padding: 0 0.25rem; border-radius: 0.25rem; background: var(--color-accent, teal); color: var(--color-on-accent, white); font-weight: 600; white-space: nowrap; }
piano-roll roll-note[now] { background: var(--color-hint-deep, orange); color: black; }
piano-roll roll-head { z-index: 2; grid-row: 1 / -1; width: 2px; margin-left: -1px; background: var(--color-hint-deep, orange); pointer-events: none; }
piano-roll roll-head[hidden] { display: none; }
piano-roll roll-empty { grid-column: 1 / -1; padding: 0 0.4rem; align-self: center; color: var(--color-text-info, gray); }
`;

export default class PianoRoll extends HTMLElement {
	static get observedAttributes() {
		return ["notes", "steps", "step", "chord", "view"];
	}
	get notes() {
		return parseTimed(this.getAttribute("notes"));
	}
	set notes(notes) {
		this.setAttribute("notes", formatTimed(notes));
	}
	connectedCallback() {
		if (!document.getElementById("piano-roll-style")) {
			const s = document.createElement("style");
			s.id = "piano-roll-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		this.render();
	}
	attributeChangedCallback(name, before, after) {
		if (!this.isConnected || before === after) return;
		if (name === "step") this.light();
		else this.render();
	}
	label(midi) {
		const view = this.getAttribute("view") || "names";
		const chord = parseChord(this.getAttribute("chord"));
		if (view === "midi") return String(midi);
		if (view === "chord" && chord) return degree(midi, chord.bass);
		return pretty(spell(midi, chord));
	}
	render() {
		const notes = this.notes;
		const steps = Number(this.getAttribute("steps")) || 16;
		const pitches = [...new Set(notes.map((n) => n.midi))].sort((a, b) => b - a);
		const row = (m) => pitches.indexOf(m) + 1;
		this.style.setProperty("--steps", steps);
		this.setAttribute("role", "img");
		this.setAttribute("aria-label", ui("notes_list", { notes: notes.map((n) => this.label(n.midi)).join(", ") || ui("notes_none") }));
		if (!notes.length) {
			this.innerHTML = `<roll-empty>${ui("no_notes")}</roll-empty>`;
			return;
		}
		this.innerHTML =
			pitches.map((m) => `<roll-key style="grid-row: ${row(m)}">${this.label(m)}</roll-key><roll-lane style="grid-row: ${row(m)}" ${BLACK.includes(m % 12) ? "black" : ""}></roll-lane>`).join("") +
			notes
				.map((n, i) => `<roll-note n="${i}" style="grid-row: ${row(n.midi)}; grid-column: ${n.step + 2} / span ${Math.max(1, Math.min(n.len, steps - n.step))}${n.level ? `; opacity: ${0.55 + n.level * 0.45}` : ""}">${n.len >= 2 ? this.label(n.midi) : ""}</roll-note>`)
				.join("") +
			`<roll-head hidden></roll-head>`;
		this._notes = notes;
		this.$notes = [...this.querySelectorAll("roll-note")];
		this.$head = this.querySelector("roll-head");
		this.light();
	}
	light() {
		if (!this.$head) return;
		const at = this.getAttribute("step");
		const step = at === null ? -1 : Number(at);
		this.$head.hidden = step < 0;
		if (step >= 0) this.$head.style.gridColumn = step + 2;
		const notes = this._notes;
		this.$notes.forEach((el, i) => {
			const n = notes[i];
			el.toggleAttribute("now", step >= n.step && step < n.step + n.len);
		});
	}
}
