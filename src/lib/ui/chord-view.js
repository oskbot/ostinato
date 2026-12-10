/*
  <chord-view name="Am"></chord-view>

  Shows a chord: its name, its notes and a small keyboard with them marked.
  Buttons ask the page to sound it, all at once or one note at a time.

  Attributes: name (a chord symbol: C, Am, G7, Fmaj7, Dm7, F#m…)
  Events out: notes:play { midi: [..], gap: ms } — <piano-app> plays it on the
  keyboard at the bottom, so you see the keys and hear it on your sound.
*/
import { parseChord, pretty } from "../music/chords.js";
import { ui, named } from "../i18n/index.js";

const STYLE = `
chord-view { display: block; }
chord-view header { display: flex; align-items: baseline; gap: var(--space-3); flex-wrap: wrap; }
chord-view header strong { font-size: 3rem; line-height: 1; }
chord-view header span { color: var(--color-text-info, gray); }
chord-view ol { display: flex; gap: var(--space-2); padding: 0; margin: var(--space-4) 0; list-style: none; }
chord-view ol li { flex: 1; display: flex; flex-direction: column; align-items: center; padding: var(--space-2) var(--space-1); border-radius: var(--radius, 0.6rem); background: var(--color-bg-2, #eee); }
chord-view ol li b { font-size: 1.5rem; }
chord-view ol li small { font-size: 0.75rem; color: var(--color-text-info, gray); text-align: center; }
chord-view menu { display: flex; gap: var(--space-2); padding: 0; margin: 0 0 var(--space-5); }
chord-view menu button { flex: 1; min-height: 3rem; font-size: 1rem; font-weight: 600; border: 0; border-radius: var(--radius, 0.6rem); background: var(--color-accent, teal); color: var(--color-on-accent, white); }
chord-view menu button[name="arpeggio"] { background: var(--color-bg-2, #eee); color: inherit; }
chord-view menu loop-toggle button { flex: none; width: 3rem; height: 3rem; min-height: 0; background: var(--color-bg-2, #eee); color: inherit; }
chord-view menu loop-toggle[on] button { background: var(--color-hint, gold); color: #000; }
`;

export default class ChordView extends HTMLElement {
	static get observedAttributes() {
		return ["name"];
	}
	connectedCallback() {
		if (!document.getElementById("chord-view-style")) {
			const s = document.createElement("style");
			s.id = "chord-view-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		this.render();
	}
	attributeChangedCallback() {
		this.isConnected && this.render();
	}
	get chord() {
		return parseChord(this.getAttribute("name"));
	}
	render() {
		const c = this.chord;
		if (!c) {
			this.textContent = `Unknown chord "${this.getAttribute("name")}"`;
			return;
		}
		this.innerHTML = `
			<header><strong>${named(c.symbol)}</strong><span lang="en">${pretty(c.root)} ${c.quality} · ${c.mood}</span></header>
			<key-map notes="${c.notes.join(" ")}" octaves="2" play="none"></key-map>
			<ol>${c.parts.map((p) => `<li><b>${named(p.note)}</b><small lang="en">${p.interval}</small></li>`).join("")}</ol>
			<menu>
				<button name="play" shortcut="play">${ui("hear_it_play")}</button>
				<button name="arpeggio">${ui("one_by_one")}</button>
				<loop-toggle notes="${c.voicing.join(" ")}" label="${named(c.symbol)}"></loop-toggle>
			</menu>`;
		if (this._gap !== undefined) this.play(this._gap, true);
		this.querySelector('[name="play"]').addEventListener("click", () => this.play(0));
		this.querySelector('[name="arpeggio"]').addEventListener("click", () => this.play(350));
	}
	play(gap, follow = false) {
		this._gap = gap;
		const c = this.chord;
		this.dispatchEvent(new CustomEvent("notes:play", { bubbles: true, detail: { midi: c.voicing, gap, by: (this._by ??= {}), follow } }));
	}
}
