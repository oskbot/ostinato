/*
  <chord-view name="Am"></chord-view>

  Shows a chord: its name, its notes and a small keyboard with them marked.
  Buttons ask the page to sound it, all at once or one note at a time.

  Attributes: name (a chord symbol: C, Am, G7, Fmaj7, Dm7, F#m…)
  Events out: notes:play { midi: [..], gap: ms } — <piano-app> plays it on the
  keyboard at the bottom, so you see the keys and hear it on your sound.
*/
import { parseChord, pretty } from "../music/chords.js";

const BLACK = [1, 3, 6, 8, 10];
const STYLE = `
chord-view { display: block; }
chord-view header { display: flex; align-items: baseline; gap: 0.8rem; flex-wrap: wrap; }
chord-view header strong { font-size: 3rem; line-height: 1; }
chord-view header span { color: var(--color-text-info, gray); }
chord-view ol { display: flex; gap: 0.5rem; padding: 0; margin: 1rem 0; list-style: none; }
chord-view ol li { flex: 1; display: flex; flex-direction: column; align-items: center; padding: 0.5rem 0.3rem; border-radius: var(--radius, 0.6rem); background: var(--color-bg-2, #eee); }
chord-view ol li b { font-size: 1.5rem; }
chord-view ol li small { font-size: 0.75rem; color: var(--color-text-info, gray); text-align: center; }
chord-view chord-keys { display: flex; position: relative; height: 5.5rem; margin: 0.5rem 0 1rem; }
chord-view chord-key { flex: 1; border: 1px solid #0003; border-radius: 0 0 0.35rem 0.35rem; background: white; }
chord-view chord-key[black] { position: absolute; top: 0; width: calc(100% / var(--whites) * 0.6); height: 58%; background: #222; z-index: 1; border: 0; }
chord-view chord-key[on] { background: var(--color-hint, gold); }
chord-view chord-key[black][on] { background: var(--color-hint-deep, orange); }
chord-view menu { display: flex; gap: 0.6rem; padding: 0; margin: 0 0 1.2rem; }
chord-view menu button { flex: 1; min-height: 3rem; font-size: 1rem; font-weight: 600; border: 0; border-radius: var(--radius, 0.6rem); background: var(--color-accent, teal); color: white; }
chord-view menu button[name="arpeggio"] { background: var(--color-bg-2, #eee); color: inherit; }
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
		// a keyboard from the C below the chord to the end of the octave above it
		const from = c.voicing[0] - (c.voicing[0] % 12);
		const to = from + 24;
		const keys = [];
		let whites = 0;
		for (let m = from; m < to; m++) {
			const black = BLACK.includes(m % 12);
			const on = c.voicing.includes(m);
			if (black) keys.push(`<chord-key black ${on ? "on" : ""} style="left: calc(100% / var(--whites) * ${whites} - 100% / var(--whites) * 0.3)"></chord-key>`);
			else (whites++, keys.push(`<chord-key ${on ? "on" : ""}></chord-key>`));
		}
		this.innerHTML = `
			<header><strong>${c.label}</strong><span>${pretty(c.root)} ${c.quality} · ${c.mood}</span></header>
			<chord-keys style="--whites: ${whites}">${keys.join("")}</chord-keys>
			<ol>${c.parts.map((p) => `<li><b>${pretty(p.note)}</b><small>${p.interval}</small></li>`).join("")}</ol>
			<menu>
				<button name="play">▶ Hear it</button>
				<button name="arpeggio">One by one</button>
			</menu>`;
		this.querySelector('[name="play"]').addEventListener("click", () => this.play(0));
		this.querySelector('[name="arpeggio"]').addEventListener("click", () => this.play(350));
	}
	play(gap) {
		const c = this.chord;
		this.dispatchEvent(new CustomEvent("notes:play", { bubbles: true, detail: { midi: c.voicing, gap } }));
	}
}
