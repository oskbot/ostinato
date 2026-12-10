/*
  <step-grid rows="42:X.x.X.x.X.x.X.x. 38:....X.......X... 36:X.....x.X......." step="4"></step-grid>

  A drum machine's step grid: one row per sound, one button per step.
  Tap a step to switch it on or off.

  Attributes:
    rows    the pattern: "key:steps" per sound, by General MIDI percussion key, one character per step
            ("." rest, "x" hit, "X" accent, "o" ghost; see src/lib/music/patterns.js), or the same as JSON
    step    the step playing now, lit; leave out (or -1) when stopped
    labels  "names" (default: Kick, Snare, Hat) or "midi" (36, 38, 42)
    readonly  shown, not edited: the steps can't be tapped (a pattern that plays while you do something else)
  Events out: step:toggle { key, step, on, rows } (rows: the whole new pattern)
  Rows go cymbals on top, kick at the bottom, like on the machines.
*/
import { LEVELS, drumName as ownName, toggleStep, DRUM_NAMES, parseRows, formatRows } from "../music/patterns.js";
import { ui } from "../i18n/index.js";
/* a drummer's name for it in the page's language; the full General MIDI name stays English */
const drumName = (key) => (ui(`drum_${key}`) === `drum_${key}` ? ownName(key) : ui(`drum_${key}`));

const STYLE = `
step-grid { display: block; container-type: inline-size; }
step-grid step-row { display: grid; grid-template-columns: 3.4rem 1fr; gap: var(--space-1); align-items: center; padding: var(--space-1) 0; border-top: 1px solid #0001; }
step-grid step-row:first-child { border-top: 0; }
step-grid step-row > b { font-size: 0.75rem; font-weight: 600; line-height: 1.1; color: var(--color-text-info, gray); overflow-wrap: anywhere; }
step-grid step-cells { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: var(--space-1); }
step-grid button[name="step"] { min-width: 0; height: 2.4rem; padding: 0; border: 0; border-radius: 0.35rem; background: var(--color-bg, #f4f4f4); box-shadow: inset 0 0 0 1px #0001; touch-action: manipulation; }
step-grid button[name="step"][beat-odd] { background: var(--color-bg-2, #e8e8e8); }
step-grid button[name="step"][aria-pressed="true"] { background: var(--color-accent, teal); }
step-grid button[name="step"][level="X"] { box-shadow: inset 0 0 0 3px #0004; }
step-grid button[name="step"][level="o"] { opacity: 0.55; }
step-grid button[name="step"][now] { outline: 3px solid var(--color-hint-deep, orange); outline-offset: -3px; }
step-grid button[name="step"][now][aria-pressed="true"] { background: var(--color-hint-deep, orange); }
@container (min-width: 36rem) {
	step-grid step-row { grid-template-columns: 5rem 1fr; }
	step-grid step-cells { grid-template-columns: repeat(16, minmax(0, 1fr)); }
	step-grid button[name="step"] { height: 2.2rem; }
}
`;

export default class StepGrid extends HTMLElement {
	static get observedAttributes() {
		return ["rows", "step", "labels", "readonly"];
	}
	get rows() {
		return parseRows(this.getAttribute("rows"));
	}
	set rows(rows) {
		this.setAttribute("rows", formatRows(rows));
	}
	connectedCallback() {
		if (!document.getElementById("step-grid-style")) {
			const s = document.createElement("style");
			s.id = "step-grid-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		if (!this._onClick) {
			this._onClick = (e) => this.toggle(e.target.closest('button[name="step"]'));
			this.addEventListener("click", this._onClick);
		}
		this.render();
	}
	attributeChangedCallback(name, before, after) {
		if (!this.isConnected || before === after || this._self) return;
		if (name === "step") this.light();
		else this.render();
	}
	render() {
		const rows = this.rows;
		const midi = this.getAttribute("labels") === "midi";
		const keys = Object.keys(rows).map(Number).sort((a, b) => b - a);
		this.setAttribute("role", "group");
		this.setAttribute("aria-label", ui("drum_steps"));
		this.innerHTML = keys
			.map((key) => {
				const line = rows[key];
				const name = drumName(key);
				const cells = [...line]
					.map((c, i) => {
						const on = LEVELS[c] > 0;
						return `<button name="step" value="${i}" aria-pressed="${on}"${this.hasAttribute("readonly") ? " disabled" : ""} ${on ? `level="${c}"` : ""} ${Math.floor(i / 4) % 2 ? "beat-odd" : ""} aria-label="${ui("drum_step", { name, n: i + 1 })}"></button>`;
					})
					.join("");
				return `<step-row key="${key}"><b title="${DRUM_NAMES[key] || name} (${key})">${midi ? key : name}</b><step-cells>${cells}</step-cells></step-row>`;
			})
			.join("");
		this.$now = [];
		this.light();
	}
	light() {
		const step = this.getAttribute("step");
		this.$now?.forEach((b) => b.removeAttribute("now"));
		this.$now = step === null || step < 0 ? [] : [...this.querySelectorAll(`button[name="step"][value="${step}"]`)];
		this.$now.forEach((b) => b.setAttribute("now", ""));
	}
	toggle(button) {
		if (!button || this.hasAttribute("readonly")) return;
		const key = Number(button.closest("step-row").getAttribute("key"));
		const step = Number(button.value);
		const rows = toggleStep(this.rows, key, step);
		const on = LEVELS[rows[key][step]] > 0;
		// update this button in place, so focus and the lit step stay put
		button.setAttribute("aria-pressed", on);
		on ? button.setAttribute("level", rows[key][step]) : button.removeAttribute("level");
		this._self = true;
		this.setAttribute("rows", formatRows(rows));
		this._self = false;
		this.dispatchEvent(new CustomEvent("step:toggle", { bubbles: true, detail: { key, step, on, rows } }));
	}
}
