/*
  <gm-sounds></gm-sounds>

  Every General MIDI sound, by family: the 128 programs and the drum kit.
  Tap one and the keyboard at the bottom of the page switches to it and
  plays a few notes; it keeps that sound until you pick another.

  Attributes:
    family   show one family only: "piano", "organ", "brass", "drums"…
  State: the button of the sound in use has [selected].
  Events out: sound:select { id }, then notes:play { midi, gap }.
*/
import { GM_PROGRAMS, GM_FAMILIES, GM_DRUMS } from "../piano/synths/gm-names.js";
import { ui } from "../i18n/index.js";

const STYLE = `
gm-sounds { display: block; }
gm-sounds section { margin: var(--space-4) 0 var(--space-5); }
gm-sounds h3 { margin: 0 0 var(--space-2); font-size: 1rem; }
gm-sounds menu { display: grid; grid-template-columns: repeat(auto-fill, minmax(7.5rem, 1fr)); gap: var(--space-1); padding: 0; margin: 0; list-style: none; }
gm-sounds menu > li { margin: 0; }
gm-sounds button { display: flex; gap: var(--space-1); align-items: baseline; width: 100%; min-height: 2.75rem; padding: var(--space-2) var(--space-2); line-height: 1.2; text-align: left; border: 1px solid #0002; border-radius: var(--radius, 0.6rem); background: var(--color-bg, white); color: inherit; font: inherit; font-size: 0.92rem; cursor: pointer; touch-action: manipulation; }
gm-sounds button small { min-width: 1.5rem; font-size: 0.75em; color: var(--color-text-info, gray); font-variant-numeric: tabular-nums; }
gm-sounds button[selected] { background: var(--color-hint, gold); border-color: transparent; font-weight: 600; }
gm-sounds button:active { filter: brightness(0.92); }
`;

// what to play so each family is heard at its best
const PHRASE = {
	bass: { midi: [36, 43, 48, 43], gap: 260 },
	"synth-pad": { midi: [60, 64, 67], gap: 0, duration: 2400 },
	ensemble: { midi: [60, 64, 67], gap: 0, duration: 2000 },
	"synth-effects": { midi: [60], gap: 0, duration: 2600 },
	"sound-effects": { midi: [60], gap: 0, duration: 2200 },
	percussive: { midi: [48, 55, 60, 55], gap: 220 },
	organ: { midi: [60, 64, 67, 72], gap: 0, duration: 1400 },
};
const DEFAULT_PHRASE = { midi: [60, 64, 67, 72], gap: 220, duration: 900 };
const GROOVE = { midi: [36, 42, 38, 42, 36, 36, 38, 46], gap: 180, duration: 300 };

export default class GmSounds extends HTMLElement {
	static get observedAttributes() {
		return ["family"];
	}
	connectedCallback() {
		if (!document.getElementById("gm-sounds-style")) {
			const s = document.createElement("style");
			s.id = "gm-sounds-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		if (!this._onClick) {
			this._onClick = (e) => {
				const $b = e.target.closest("button[value]");
				if ($b) this.pick($b);
			};
			this.addEventListener("click", this._onClick);
			this._onChange = (e) => this.mark(e.detail?.id);
		}
		document.addEventListener("sound:change", this._onChange);
		this.render();
	}
	disconnectedCallback() {
		document.removeEventListener("sound:change", this._onChange);
	}
	attributeChangedCallback() {
		if (this.isConnected) this.render();
	}
	pick($b) {
		const id = $b.value;
		document.dispatchEvent(new CustomEvent("sound:select", { detail: { id } }));
		this.mark(id);
		const key = $b.getAttribute("key");
		const phrase = key ? { midi: [Number(key)], gap: 0, duration: 400 } : id === "gm-drums" ? GROOVE : PHRASE[$b.getAttribute("family")] || DEFAULT_PHRASE;
		document.dispatchEvent(new CustomEvent("notes:play", { detail: phrase }));
	}
	mark(id) {
		if (!id) return;
		this._last = id;
		for (const $b of this.querySelectorAll("button[value]")) $b.toggleAttribute("selected", $b.value === id && !$b.hasAttribute("key"));
	}
	render() {
		const only = this.getAttribute("family");
		const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
		const families = GM_FAMILIES.filter((f) => !only || f.id === only)
			.map(
				(f) => `<section family="${f.id}" lang="en"><h3>${esc(f.name)}</h3><menu>${GM_PROGRAMS.filter((p) => p.family === f.id)
					.map((p) => `<li><button value="gm-${p.program}" family="${f.id}"><small>${p.program + 1}</small>${esc(p.name)}</button></li>`)
					.join("")}</menu></section>`,
			)
			.join("");
		const drums =
			!only || only === "drums"
				? `<section family="drums"><h3>${ui("gm_drums")}</h3><menu><li><button value="gm-drums"><small>${ui("gm_kit")}</small>${ui("gm_groove")}</button></li>${GM_DRUMS.map(
						(d) => `<li><button value="gm-drums" key="${d.key}" lang="en"><small>${d.key}</small>${esc(d.name)}</button></li>`,
					).join("")}</menu></section>`
				: "";
		this.innerHTML = families + drums;
		this.mark(this._last || document.querySelector("piano-audio")?.getAttribute("sound"));
	}
}
