/*
  <ear-quiz kinds="major minor" rounds="8"></ear-quiz>

  Ear training: it plays a chord you can't see, you say what it was.
  Wrong answers play both chords side by side, so you hear the difference.

  Attributes:
    kinds   chord kinds to tell apart: major minor 7 maj7 m7 (default "major minor")
    rounds  how many in a go (default 8)
  Events out:
    notes:play { midi, gap, hidden: true }  the keyboard plays it without lighting keys
    quiz:end { right, total, passed }       passed is 3 out of 4 or better
*/
import { parseChord } from "../music/chords.js";
import { ui, pageLang, named } from "../i18n/index.js";
import { transport } from "../audio/transport.js";
import { afterBeats } from "../audio/phrase-player.js";

const KINDS = {
	major: { suffix: "", label: "Major", hint: "bright, settled" },
	minor: { suffix: "m", label: "Minor", hint: "dark, inward" },
	7: { suffix: "7", label: "Dominant 7", hint: "restless, bluesy" },
	maj7: { suffix: "maj7", label: "Major 7", hint: "dreamy, soft" },
	m7: { suffix: "m7", label: "Minor 7", hint: "mellow, smoky" },
};
// roots that keep the chord in a comfortable middle range
const ROOTS = ["C", "D", "E", "F", "G", "A", "Bb", "Eb", "Ab"];

const STYLE = `
ear-quiz { display: block; margin: var(--space-5) 0; padding: var(--space-4) var(--space-4); border-radius: var(--radius, 0.6rem); background: var(--color-surface, white); box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08); }
ear-quiz header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: var(--space-3); }
ear-quiz header output { color: var(--color-text-info, gray); font-size: 0.9rem; }
ear-quiz button { min-height: 3rem; font-size: 1.05rem; font-weight: 600; border: 0; border-radius: var(--radius, 0.6rem); }
ear-quiz button[name="listen"] { width: 100%; background: var(--color-accent, teal); color: var(--color-on-accent, white); font-size: 1.15rem; }
ear-quiz menu { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: var(--space-2); padding: 0; margin: var(--space-3) 0 0; }
ear-quiz menu button { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: var(--space-2); background: var(--color-bg-2, #eee); color: inherit; }
ear-quiz menu button small { font-weight: normal; font-size: 0.75rem; opacity: 0.7; }
ear-quiz menu button[right] { background: var(--color-done, green); color: var(--color-on-accent, white); }
ear-quiz menu button[wrong] { background: var(--color-wrong, #c8553d); color: var(--color-on-accent, white); }
ear-quiz menu button:disabled:not([right]):not([wrong]) { opacity: 0.5; }
ear-quiz p { margin: var(--space-3) 0 0; min-height: 1.5em; }
/* before you listen: quieter ink, still readable */
ear-quiz[waiting] menu { pointer-events: none; }
ear-quiz[waiting] menu button { --button-ink: var(--color-text-info, #555); color: var(--color-text-info, #555); }
ear-quiz[waiting] menu button small { opacity: 1; }

`;

export default class EarQuiz extends HTMLElement {
	get kinds() {
		return (this.getAttribute("kinds") || "major minor").split(/\s+/).filter((k) => KINDS[k]);
	}
	get rounds() {
		return Number(this.getAttribute("rounds")) || 8;
	}
	connectedCallback() {
		if (!document.getElementById("ear-quiz-style")) {
			const s = document.createElement("style");
			s.id = "ear-quiz-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		this.reset();
	}
	disconnectedCallback() {
		this._cancelCompare?.();
		this._cancelCompare = null;
	}
	reset() {
		this._cancelCompare?.();
		this._cancelCompare = null;
		this.right = 0;
		this.round = 0;
		this.current = null;
		// the quiz's words in the page's language; the hints are lesson words, English
		this.lang = pageLang();
		this.innerHTML = `
			<header><strong>${ui("quiz_listen")}</strong><output>${ui("quiz_to_go", { n: this.rounds })}</output></header>
			<button name="listen" shortcut="play">${ui("quiz_play")}</button>
			<menu>${this.kinds.map((k) => `<button name="answer" value="${k}">${ui("quiz_" + k)}<small lang="en">${KINDS[k].hint}</small></button>`).join("")}</menu>
			<p></p>`;
		this.$listen = this.querySelector('[name="listen"]');
		this.$out = this.querySelector("output");
		this.$say = this.querySelector("p");
		this.$listen.addEventListener("click", () => (this.current ? this.play(this.current) : this.next()));
		this.querySelectorAll('[name="answer"]').forEach((b) => b.addEventListener("click", () => this.answer(b)));
		this.toggleAttribute("waiting", true);
	}
	next() {
		if (this.round >= this.rounds) return this.reset();
		const kind = this.kinds[Math.floor(Math.random() * this.kinds.length)];
		const root = ROOTS[Math.floor(Math.random() * ROOTS.length)];
		this.current = { kind, chord: parseChord(root + KINDS[kind].suffix) };
		this.querySelectorAll('[name="answer"]').forEach((b) => (b.disabled = false, b.removeAttribute("right"), b.removeAttribute("wrong")));
		this.$say.textContent = ui("quiz_what");
		this.$listen.textContent = ui("quiz_again");
		this.toggleAttribute("waiting", false);
		this.play(this.current);
	}
	play({ chord }, gap = 0) {
		this.dispatchEvent(new CustomEvent("notes:play", { bubbles: true, detail: { midi: chord.voicing, gap, hidden: true, duration: 1600 } }));
	}
	answer($b) {
		if (!this.current) return;
		const { kind, chord } = this.current;
		const ok = $b.value === kind;
		this.round++;
		if (ok) this.right++;
		this.querySelectorAll('[name="answer"]').forEach((b) => {
			b.disabled = true;
			if (b.value === kind) b.toggleAttribute("right", true);
		});
		if (!ok) $b.toggleAttribute("wrong", true);
		const name = named(chord.symbol);
		if (ok) {
			this.$say.textContent = ui("quiz_yes", { name, kind: ui("quiz_said_" + kind), notes: chord.notes.map((n) => named(n)).join("–") });
			this.play(this.current, 120);
		} else {
			// play what you said, then what it was, so the difference sticks
			const said = parseChord(chord.root + KINDS[$b.value].suffix);
			this.$say.textContent = ui("quiz_was", { name, kind: ui("quiz_said_" + kind) });
			this.play({ chord: said });
			const was = this.current;
			this._cancelCompare?.();
			this._cancelCompare = afterBeats(transport, 2, () => this.isConnected && this.play(was));
		}
		this.current = null;
		this.$out.textContent = ui("quiz_score", { right: this.right, round: this.round, left: this.rounds - this.round });
		if (this.round >= this.rounds) {
			const passed = this.right / this.rounds >= 0.75;
			this.$say.textContent += " " + ui(passed ? "quiz_passed" : "quiz_failed", { right: this.right, n: this.rounds });
			this.$listen.textContent = ui("quiz_restart");
			this.dispatchEvent(new CustomEvent("quiz:end", { bubbles: true, detail: { right: this.right, total: this.rounds, passed } }));
		} else this.$listen.textContent = ui("quiz_next");
	}
}
