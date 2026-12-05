/*
  <piano-app> the instrument dock: a keyboard that fills the width of the
  screen, with a small bar to move up and down octaves, pick a sound,
  and fold it away.

  Attributes:
  - root-octave: lowest octave shown (default 4, so the middle sits under your hands)
  - octaves: how many to show; left out, it fits the screen (2 on a phone)
  - folded: keys hidden, only the bar shows

  Events: noteon / noteoff bubble up from the keyboard, as everywhere.
*/
const MIN_OCTAVE = 1;
const MAX_OCTAVE = 7;

export default class PianoApp extends HTMLElement {
	get rootOctave() {
		return Number(this.getAttribute("root-octave")) || 4;
	}
	get octaves() {
		const fixed = Number(this.getAttribute("octaves"));
		if (fixed) return fixed;
		const w = this.clientWidth || window.innerWidth;
		return w < 640 ? 2 : w < 1100 ? 3 : 4;
	}

	connectedCallback() {
		if (this.$vst) return;
		this.innerHTML = `
			<menu>
				<button name="down" title="Lower octave" aria-label="Lower octave">‹</button>
				<button name="up" title="Higher octave" aria-label="Higher octave">›</button>
				<button name="fold" title="Hide the keys" aria-label="Hide the keys"></button>
				<button name="sound" title="Sound and MIDI" aria-label="Sound and MIDI">⚙︎</button>
			</menu>`;
		this.$vst = document.createElement("piano-vst");
		this.append(this.$vst);
		this.$fold = this.querySelector('[name="fold"]');
		this.querySelector('[name="down"]').addEventListener("click", () => this.shift(-1));
		this.querySelector('[name="up"]').addEventListener("click", () => this.shift(1));
		this.$fold.addEventListener("click", () => this.toggleAttribute("folded"));
		this.querySelector('[name="sound"]').addEventListener("click", () => this.toggleAttribute("settings"));
		this._onResize = () => this.fit();
		window.addEventListener("resize", this._onResize);
		// anything on the page can ask to hear notes: notes:play { midi: [..], gap }
		this._onPlay = (e) => this.playNotes(e.detail);
		document.addEventListener("notes:play", this._onPlay);
		this._onShow = (e) => this.show(e.detail?.midi || []);
		document.addEventListener("notes:show", this._onShow);
		// the computer keyboard plays the dock from anywhere on the page, unless you're typing
		this._onKey = (e) => this.onKey(e);
		document.addEventListener("keydown", this._onKey);
		document.addEventListener("keyup", this._onKey);
		// piano-vst builds its keyboard on connect
		queueMicrotask(() => this.fit());
	}
	disconnectedCallback() {
		window.removeEventListener("resize", this._onResize);
		document.removeEventListener("notes:play", this._onPlay);
		document.removeEventListener("notes:show", this._onShow);
		document.removeEventListener("keydown", this._onKey);
		document.removeEventListener("keyup", this._onKey);
	}

	/* a demo: played on the keys so you see and hear it; quests ignore notes marked demo */
	playNotes({ midi = [], gap = 0, duration = 1400, hidden = false } = {}) {
		const $l = this.$layout;
		if (!$l) return;
		// hidden: for ear training, sound only, no keys lit
		if (hidden) {
			const send = (type, m) => $l.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: { ...$l.getMidiNoteInfo(m), demo: true } }));
			midi.forEach((m, i) => {
				setTimeout(() => send("noteon", m), i * gap);
				setTimeout(() => send("noteoff", m), i * gap + duration);
			});
			return;
		}
		this.show(midi);
		midi.forEach((m, i) => {
			const note = () => ({ ...$l.getMidiNoteInfo(m), demo: true });
			setTimeout(() => $l.playNote(note()), i * gap);
			setTimeout(() => $l.stopNote(note()), i * gap + duration);
		});
	}
	/* open the dock and move it so these notes are on screen */
	show(midi) {
		if (!midi.length) return;
		this.removeAttribute("folded");
		const low = Math.floor(Math.min(...midi) / 12);
		const high = Math.floor(Math.max(...midi) / 12);
		if (low < this.rootOctave || high >= this.rootOctave + this.octaves) {
			this.setAttribute("root-octave", Math.max(MIN_OCTAVE, Math.min(low, high - this.octaves + 1)));
			this.fit();
		}
	}
	onKey(e) {
		const $l = this.$layout;
		if (!$l?.keyIsPianoKey || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
		if ($l.contains(e.target)) return; // focused: it listens itself
		if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
		if (!$l.keyboardTable || !$l.keyIsPianoKey(e.key)) return;
		e.type === "keydown" ? $l.onKeydown(e) : $l.onKeyup(e);
	}
	get $layout() {
		return this.querySelector("piano-layout");
	}
	shift(by) {
		const root = Math.max(MIN_OCTAVE, Math.min(MAX_OCTAVE - this.octaves + 1, this.rootOctave + by));
		this.setAttribute("root-octave", root);
		this.fit();
	}
	fit() {
		const $l = this.$layout;
		if (!$l) return;
		const octaves = this.octaves;
		this.style.setProperty("--white-keys", octaves * 7);
		if ($l.getAttribute("octaves") != octaves) $l.setAttribute("octaves", octaves);
		if ($l.getAttribute("root-octave") != this.rootOctave) $l.setAttribute("root-octave", this.rootOctave);
		this.$fold.textContent = this.hasAttribute("folded") ? "▴" : "▾";
	}
	static get observedAttributes() {
		return ["folded"];
	}
	attributeChangedCallback() {
		this.$fold && this.fit();
	}
}
