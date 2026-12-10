/* <piano-app> playing for others, and moving its keys: notes:play (held or as a phrase), notes:show, following what sounds, the computer keys' arrows, scrolling and fitting the keys. Methods mixed into PianoApp. */
import { icon } from "../../ui/icons.js";
import { ui } from "../../i18n/index.js";
import { settings } from "../../store/settings.js";
import { player } from "../../audio/player.js";
import { heard, DOCK } from "../../audio/player-state.js";
import { MIN_OCTAVE, MAX_OCTAVE, LOW, whiteIndex, whiteAt, TOTAL_WHITE } from "./piano-app-keys.js";
import { holdIds, holdNotes } from "./piano-app-hold.js";

export const play = {
	/* notes:play with hold: owner, see holdNotes */
	hold(owner, midi = []) {
		if (!this.$layout) return;
		this._holds ??= new Map();
		// a page that holds notes is its own keyboard: the dock stays as it is, folded or where it was
		holdNotes(this.$layout, this._holds, owner, midi);
	},
	/* let go of every hold (folded, gone) */
	letGo() {
		this.$layout?.releaseAll((s) => s.startsWith("hold:"));
		for (const owner of this._holds?.keys() || []) holdIds.delete(owner);
		this._holds?.clear();
	},
	playNotes({ midi = [], gap = 0, duration = 1400, hidden = false, loop = false, again = false, hold, label, program, by, velocity, follow = false } = {}) {
		const $l = this.$layout;
		if (hold != null) return this.hold(hold, midi);
		if (!$l || !midi.length) return;
		// follow: what the loop's source now shows; the loop it started (and nobody has taken over) plays it from its next pass, as set; no loop, nothing starts
		if (follow) {
			if (!by || this._last?.by !== by || !this.hasAttribute("looping")) return;
			this._last = { ...this._last, midi, label: label ?? this._last.label };
			// the new name, for the stop (the loop itself goes on)
			this._loops = heard(this._loops, { owner: DOCK, playing: true, looping: true, label: this._last.label, by });
			this.showLoop();
			return player.swap(midi);
		}
		// a new sound is the one a loop repeats; asking for a loop starts it, a loop going on takes it over
		if (!again && !hidden) {
			this._last = { midi, gap, duration, label, program, by };
			if (loop || this.hasAttribute("looping")) return this.startLoop();
		}
		// hidden: for ear training, sound only, no keys lit
		if (hidden) {
			const send = (type, m) => $l.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: { ...$l.getMidiNoteInfo(m), velocity: 100, channel: 0, source: "api", demo: true, hidden: true } }));
			player.phrase({ midi, gap, duration, loop: !!loop }, { on: (m) => send("noteon", m), off: (m) => send("noteoff", m) });
			return;
		}
		this.show(midi);
		const run = (this._demoRun = (this._demoRun || 0) + 1);
		// program: a GM sound of its own (33, a bass) on channel 1, not the keys' sound
		const channel = Number.isInteger(program) ? 1 : 0;
		if (channel) this.$vst?.$pianoAudio?.midiMessage?.(new Uint8Array([0xc0 | channel, program]));
		player.phrase(
			{ midi, gap, duration, loop: !!loop, label, by },
			{ on: (m, i) => $l.playNote({ midi: m, source: `demo:${run}:${i}`, demo: true, channel, velocity }), off: (m, i) => $l.stopNote({ midi: m, source: `demo:${run}:${i}`, channel }) },
		);
	},
	/* open the dock and move it so these notes are on screen; unfold: false leaves it folded,
	   the keys moved there for when it opens */
	show(midi, { unfold = true } = {}) {
		if (!midi.length) return;
		const folded = this.hasAttribute("folded");
		if (folded && !unfold) return this.view(midi);
		this.removeAttribute("folded");
		// unfolding fits the keys on the next frame: move after that, or it moves us back
		folded ? requestAnimationFrame(() => this.view(midi, true)) : this.view(midi, true);
	},
	/* move the view so these notes are on screen, the fewest keys away */
	view(midi, smooth) {
		// as many as fit() last laid out: this.keys reads the width, a forced layout on every computer-key note
		const n = this._keys || this.keys;
		const lo = whiteIndex(Math.min(...midi));
		const hi = whiteIndex(Math.max(...midi));
		const from = this.fromIndex;
		if (lo >= from && hi < from + n) return;
		const span = hi - lo + 1;
		const start = span >= n ? lo : lo - Math.floor((n - span) / 2);
		this.scrollToIndex(start, smooth);
	},
	queueFollow() {
		if (this._followQueued) return;
		this._followQueued = true;
		requestAnimationFrame(() => {
			this._followQueued = false;
			if (this.$layout?._pointers?.size) return void (this._followPending = true);
			this._followPending = false;
			const lit = (sel) => [...this.$layout.querySelectorAll(sel)].map((n) => Number(n.getAttribute("midi")));
			// what to play now leads (a quest's keys, the band's chord); the bass joins when it fits too
			const now = lit('piano-note[quest-hint], piano-note[jam-hint="now"]');
			const bass = lit('piano-note[jam-hint="bass"]');
			const all = lit("piano-note[quest-hint], piano-note[jam-hint]");
			// ‹ › moved the keys away from these: leave them there until something new lights
			const seen = all.sort((a, b) => a - b).join(" ");
			if (this._moved != null && this._moved === seen) return;
			this._moved = null;
			const both = [...now, ...bass];
			const midi = !now.length ? all : bass.length && whiteIndex(Math.max(...both)) - whiteIndex(Math.min(...both)) < this.keys ? both : now;
			if (midi.length) this.view(midi, true);
		});
	},
	onKey(e) {
		// the device row is not modal: Escape closes it from anywhere no dialog or popover has it first
		if (e.key === "Escape" && e.type === "keydown" && this.hasAttribute("settings") && !e.defaultPrevented && !document.querySelector("dialog[open], :popover-open")) {
			const inside = this.$row.contains(document.activeElement);
			this.removeAttribute("settings");
			if (inside) this.$gear.focus();
			return;
		}
		const $l = this.$layout;
		if (!$l?.keyIsPianoKey || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
		if ($l.contains(e.target)) return; // focused: it listens itself
		if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
		if (e.type === "keyup") return $l.onKeyup(e); // lets go of whatever that key started
		if ($l.keyIsPianoKey(e.key)) $l.onKeydown(e);
	},
	get $layout() {
		return this.$vst?.querySelector("piano-layout");
	},
	/* ‹ ›: an octave down or up, for the view and the computer keys */
	shift(by) {
		const root = Math.max(MIN_OCTAVE, Math.min(MAX_OCTAVE, this.rootOctave + by));
		this._moved = [...(this.$layout?.querySelectorAll("piano-note[quest-hint], piano-note[jam-hint]") || [])]
			.map((n) => Number(n.getAttribute("midi")))
			.sort((a, b) => a - b)
			.join(" ");
		this.setAttribute("root-octave", root);
	},
	get fromIndex() {
		return this._fromIndex ?? 0;
	},
	scrollToIndex(index, smooth = false) {
		const $l = this.$layout;
		if (!$l) return;
		index = Math.max(0, Math.min(TOTAL_WHITE - (this._keys || this.keys), Math.round(index)));
		this._fromIndex = index;
		const from = whiteAt(index);
		this.setAttribute("from", from);
		const $first = $l.querySelector(`piano-note[midi="${LOW}"]`);
		const $note = $l.querySelector(`piano-note[midi="${from}"]`);
		if (!$first || !$note) return;
		const left = $note.offsetLeft - $first.offsetLeft;
		if (Math.abs($l.scrollLeft - left) < 1) return;
		smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? $l.scrollTo({ left, behavior: "smooth" }) : ($l.scrollLeft = left);
	},
	fit(first = false) {
		const $l = this.$layout;
		if (!$l) return;
		const n = this.keys;
		const center = this._fromIndex === undefined ? null : this.fromIndex + this._keys / 2;
		this._keys = n;
		this.style.setProperty("--white-keys", n);
		// in px from the keyboard's own width (container query units cost a layout per touch on phones)
		const width = this.$vst?.clientWidth || this.clientWidth || window.innerWidth;
		const margin = parseFloat(getComputedStyle($l).marginLeft) * 2 || 0;
		$l.style.setProperty("--note-width", `${Math.floor(((width - margin) / n) * 100) / 100}px`);
		this.setAttribute("keys", n);
		this.$fold.innerHTML = icon(this.hasAttribute("folded") ? "up" : "down");
		this.$fold?.setAttribute("aria-label", ui(this.hasAttribute("folded") ? "keys_show" : "keys_hide"));
		this.$fold.title = this.$fold.getAttribute("aria-label");
		if ($l.getAttribute("keyboard-octave") != this.rootOctave) $l.setAttribute("keyboard-octave", this.rootOctave);
		let index;
		if (first) {
			// an explicit root-octave starts there; else middle C in the middle
			index = this.hasAttribute("root-octave") || this.hasAttribute("octaves") ? whiteIndex(this.rootOctave * 12) : whiteIndex(60) - Math.floor(n / 2);
		} else {
			index = center === null ? whiteIndex(this.rootOctave * 12) : Math.round(center - n / 2);
		}
		// sizes settle on the next frame
		requestAnimationFrame(() => this.scrollToIndex(index));
	},
};
