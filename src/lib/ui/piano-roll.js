/*
  <piano-roll notes="45@0+6 45@8+6 41@14+2" chord="Am" step="3"></piano-roll>

  One bar of notes as a piano roll: time runs left to right in steps,
  pitch bottom to top. Folded, like in a DAW: only the pitches that
  play get a row, so it stays small on a phone.

  Attributes:
    notes  "midi@step+len" words, 16 steps to a bar: "45@0+6 45@8+6 41@14+2"; or JSON [{ step, len, midi, vel?, mark? }]
           (mark: a word, reflected on the note, for a second voice drawn as a strip under the first: "you")
           (vel is MIDI velocity 1–127, shown as strength; the band's level 0–1 still works)
    steps  steps in the bar (default 16)
    beats  beats in the bar (default 4): where the beat lines go
    step   the step playing now: a playhead, and the notes sounding are lit
    chord  a chord symbol, to spell the notes (Bb, not A#) and give degrees
    view   how notes are labelled: "names" (default), "midi", "chord" (degrees: 1 ♭3 5);
           left out, it follows the app-wide "how notes are written" setting
           (store/notation.js), live; "staff" (that setting's fourth view) shows as names,
           this component drawing no staff of its own

  Editing (the sketchpad's roll):
    edit       every pitch from low to high gets a row, and the notes can be changed:
               tap an empty spot to add a note (a tap with one selected only lets go of it),
               drag a note to move it, drag its right edge to lengthen it.
               On a focused note: ↑ ↓ pitch (Shift: an octave), ← → time, Shift+← → length,
               Delete or Backspace removes it, Escape lets go. Letter keys stay the piano's.
    bars       how many bars (default 1); the roll scrolls in time when they don't fit
    low, high  the pitch range shown (it widens to fit the notes)
    fit        when every key from low to high won't fit readably, show only the keys
               that play, one above and one below (reflects folded; dashed lines mark keys left out)
    selected   the index of the selected note
    chords     the chords over the bars, as JSON [[{ step, label }, …] per bar] (a song's or jam's):
               a sticky row at the top of the roll
    ghosts     notes that play along but aren't edited here, as JSON [{ step, len, midi }]:
               drawn hollow and dashed, untouchable (another clip in the same link)
    rows       what a row is: "pitch" (default), or "drums": the GM kit's pads by name
               (Kick, Snare, Closed hat…), the kit's usual rows and any key that's played
  Events (edit): notes:change { notes, note } with every note after a change (note: the
  one changed or added, null when one was removed); note:select { index, note }
  (index -1: none). The page owns the notes: it sets them back, or doesn't.
*/
import { parseChord, pretty } from "../music/chords.js";
import { spell, degree, parseTimed, formatTimed } from "../music/notation.js";
import { notation } from "../store/notation.js";
import { ui, named } from "../i18n/index.js";
import { GM_DRUMS } from "../piano/synths/gm-names.js";

/* rows="drums": the GM kit's usual pads, top to bottom (cymbals, hats, toms, snare, kick), named */
const KIT = [49, 51, 46, 42, 44, 50, 48, 45, 41, 39, 38, 37, 36, 56, 54];
const KIT_ORDER = (m) => (KIT.includes(m) ? KIT.indexOf(m) : 100 + m);
const DRUM_WORD = { 36: "drum_kick", 37: "drum_rim", 38: "drum_snare", 39: "drum_clap", 41: "drum_floor_tom", 42: "drum_closed_hat", 44: "drum_pedal_hat", 45: "drum_low_tom", 46: "drum_open_hat", 48: "drum_mid_tom", 49: "drum_crash", 50: "drum_high_tom", 51: "drum_ride", 54: "drum_tambourine", 56: "drum_cowbell" };

const BLACK = [1, 3, 6, 8, 10];

const STYLE = `
piano-roll { display: grid; grid-template-columns: 2.6rem repeat(var(--steps, 16), minmax(0, 1fr)); grid-auto-rows: 1.5rem; row-gap: 1px; position: relative; padding: 2px 0; border-radius: 0.35rem; background: var(--color-bg, #f4f4f4); font-size: 0.75rem; }
piano-roll roll-key { grid-column: 1; display: flex; align-items: center; padding-left: var(--space-1); color: var(--color-text-info, gray); font-variant-numeric: tabular-nums; }
piano-roll roll-lane { grid-column: 2 / -1; background: repeating-linear-gradient(to right, #0000 0, #0000 calc(400% / var(--steps, 16) - 1px), #0002 calc(400% / var(--steps, 16) - 1px), #0002 calc(400% / var(--steps, 16))); }
piano-roll roll-lane[black] { background-color: #0000000a; }
piano-roll roll-note { z-index: 1; display: flex; align-items: center; min-width: 0; overflow: hidden; margin-right: 2px; padding: 0 var(--space-1); border-radius: 0.25rem; background: var(--color-accent, teal); color: var(--color-on-accent, white); font-weight: 600; white-space: nowrap; }
piano-roll roll-note[now] { background: var(--color-hint-deep, orange); color: black; }
/* a second voice in the same roll, like what you played against the band: a strip along the row's foot, so both show */
piano-roll roll-note[mark] { z-index: 2; align-self: end; height: 40%; padding: 0; background: var(--color-link, blue); opacity: 1 !important; }
/* chords over the bars: a row at the top that stays as the roll scrolls */
piano-roll roll-chord { z-index: 3; position: sticky; top: 0; align-self: stretch; display: flex; align-items: center; padding: 0 var(--space-1); overflow: hidden; white-space: nowrap; font-weight: 700; font-size: 0.8rem; background: var(--color-bg, #f4f4f4); border-left: 2px solid var(--color-text, #222); border-bottom: 1px solid #0002; }
piano-roll roll-key[chords] { position: sticky; top: 0; z-index: 4; }
/* ghosts: notes that play along, not edited here (another clip in the link): hollow, dashed, like the app's own notes elsewhere */
piano-roll roll-ghost { z-index: 0; margin: 2px 2px 2px 0; border: 2px dashed var(--color-accent, teal); border-radius: 0.25rem; pointer-events: none; }
piano-roll roll-head { z-index: 2; grid-row: 1 / -1; width: 2px; margin-left: -1px; background: var(--color-hint-deep, orange); pointer-events: none; }
piano-roll roll-head[hidden] { display: none; }
piano-roll roll-empty { grid-column: 1 / -1; padding: 0 var(--space-2); align-self: center; color: var(--color-text-info, gray); }
piano-roll[edit] { --row-h: 1.15rem; --step-w: 0.25rem; grid-template-columns: 2.6rem repeat(var(--cols), minmax(var(--step-w), 1fr)); grid-template-rows: repeat(var(--rows), minmax(var(--row-h), 1fr)); grid-auto-rows: unset; overflow: auto; overscroll-behavior: contain; touch-action: pan-x pan-y; padding: 0; row-gap: 0; user-select: none; -webkit-user-select: none; }
piano-roll[edit] roll-key { position: sticky; left: 0; z-index: 3; background: var(--color-bg, #f4f4f4); border-bottom: 1px solid #0001; }
piano-roll[edit][rows="drums"] { grid-template-columns: 5.2rem repeat(var(--cols), minmax(var(--step-w), 1fr)); }
piano-roll[rows="drums"] roll-key { font-size: 0.7rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
piano-roll[edit] roll-key[c] { color: var(--color-text, black); font-weight: 600; }
piano-roll[edit] roll-lane { border-bottom: 1px solid #0001; background: repeating-linear-gradient(to right, #0000 0 calc(100% * var(--steps) / var(--cols) - 2px), #0004 0 calc(100% * var(--steps) / var(--cols))), repeating-linear-gradient(to right, #0000 0 calc(100% * var(--per) / var(--cols) - 1px), #0002 0 calc(100% * var(--per) / var(--cols))); cursor: copy; }
piano-roll[edit] roll-lane[black] { background-color: #0000000d; }
piano-roll[edit] :is(roll-lane, roll-key)[gap] { border-bottom: 2px dashed #0003; }
piano-roll[edit][folded] { --row-h: 0.85rem; }
piano-roll[edit] roll-note { position: relative; margin: 2px 1px; touch-action: none; cursor: grab; outline-offset: 1px; }
piano-roll[edit] roll-note[selected] { outline: 3px solid var(--color-text, black); }
piano-roll[edit] roll-note:focus-visible { outline: 3px solid var(--color-link, blue); }
piano-roll[edit] roll-grip { position: absolute; top: 0; right: 0; bottom: 0; width: 0.9rem; cursor: ew-resize; background: linear-gradient(to right, #0000 0 40%, #fff8 40% 50%, #0000 50% 70%, #fff8 70% 80%, #0000 80%); }
@media (pointer: coarse) { piano-roll[edit] roll-grip { width: 1.4rem; } }
`;

const nameOf = (m) => pretty(spell(m));

export default class PianoRoll extends HTMLElement {
	static get observedAttributes() {
		return ["notes", "steps", "beats", "step", "chord", "view", "edit", "bars", "low", "high", "selected", "ghosts", "chords"];
	}
	get notes() {
		return parseTimed(this.getAttribute("notes"));
	}
	set notes(notes) {
		// velocity has no place in the short form: then JSON
		this.setAttribute("notes", notes.some((n) => n.vel || n.level) ? JSON.stringify(notes) : formatTimed(notes));
	}
	get steps() {
		return Number(this.getAttribute("steps")) || 16;
	}
	get beats() {
		return Number(this.getAttribute("beats")) || 4;
	}
	get cols() {
		return this.steps * (this.hasAttribute("edit") ? Math.max(1, Number(this.getAttribute("bars")) || 1) : 1);
	}
	get selected() {
		const s = this.getAttribute("selected");
		return s === null || s === "" ? -1 : Number(s);
	}
	connectedCallback() {
		if (!document.getElementById("piano-roll-style")) {
			const s = document.createElement("style");
			s.id = "piano-roll-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		if (!this._onNotation) {
			this._onNotation = () => !this.hasAttribute("view") && this.render();
			document.addEventListener("notation:change", this._onNotation);
		}
		if (!this._wired) {
			this._wired = true;
			// fit: fold or unfold as the room changes (turning the phone, folding the keys)
			let h = 0;
			new ResizeObserver(() => {
				if (!this.hasAttribute("fit") || Math.abs(this.clientHeight - h) < 8) return;
				h = this.clientHeight;
				const was = this.hasAttribute("folded");
				this.pitches(this.notes);
				if (this.hasAttribute("folded") !== was) this.render();
			}).observe(this);
			this.addEventListener("pointerdown", (e) => this.onDown(e));
			this.addEventListener("click", (e) => this.onClick(e));
			this.addEventListener("keydown", (e) => this.onKey(e));
			this.addEventListener("focusin", (e) => {
				const i = this.indexOf(e.target);
				if (i >= 0 && i !== this.selected) this.select(i);
			});
		}
		this.render();
	}
	disconnectedCallback() {
		document.removeEventListener("notation:change", this._onNotation);
		this._onNotation = null;
	}
	attributeChangedCallback(name, before, after) {
		if (!this.isConnected || before === after) return;
		if (name === "step") this.light();
		else if (name === "selected") this.markSelected();
		else this.render();
	}
	/* names | midi | chord: "staff" (no staff view here) shows as names */
	get view() {
		const v = this.getAttribute("view") || notation();
		return v === "staff" ? "names" : v;
	}
	label(midi) {
		if (this.drums) return DRUM_WORD[midi] ? ui(DRUM_WORD[midi]) : GM_DRUMS.find((d) => d.key === midi)?.name || String(midi);
		const view = this.view;
		const chord = parseChord(this.getAttribute("chord"));
		if (view === "midi") return String(midi);
		if (view === "chord" && chord) return degree(midi, chord.bass);
		return pretty(spell(midi, chord));
	}
	/* the rows, top to bottom */
	get drums() {
		return this.getAttribute("rows") === "drums";
	}
	pitches(notes) {
		// a kit: the rows a kit has (kick at the foot, cymbals at the top), and any other key that's played
		if (this.drums) return [...new Set([...KIT, ...notes.map((n) => n.midi)])].sort((a, b) => KIT_ORDER(a) - KIT_ORDER(b));
		if (!this.hasAttribute("edit")) return [...new Set(notes.map((n) => n.midi))].sort((a, b) => b - a);
		const ms = notes.map((n) => n.midi);
		let low = Number(this.getAttribute("low")) || 57;
		let high = Number(this.getAttribute("high")) || 72;
		low = Math.max(0, Math.min(low, ...ms));
		high = Math.min(127, Math.max(high, ...ms));
		const all = Array.from({ length: high - low + 1 }, (_, i) => high - i);
		// fit: when every key's row won't fit readably, only the keys that play (and one above and below)
		const rowPx = 1.15 * parseFloat(getComputedStyle(document.documentElement).fontSize || "16");
		const fold = this.hasAttribute("fit") && ms.length && this.clientHeight > 0 && all.length * rowPx > this.clientHeight;
		this.toggleAttribute("folded", !!fold);
		if (!fold) return all;
		return [...new Set([...ms, Math.min(127, Math.max(...ms) + 1), Math.max(0, Math.min(...ms) - 1)])].sort((a, b) => b - a);
	}
	render() {
		const notes = this.notes;
		const edit = this.hasAttribute("edit");
		const steps = this.steps;
		const cols = this.cols;
		// notes that play along but aren't edited here (a layer in a link): drawn hollow, given rows too
		let ghosts = [];
		try {
			ghosts = JSON.parse(this.getAttribute("ghosts") || "[]");
		} catch (e) {}
		const pitches = this.pitches(this.drums ? notes : [...notes, ...ghosts]); // a kit: its own pads only
		this._pitches = pitches;
		// chords over the bars (a song's or jam's): a row of their own at the top, sticky
		let chords = null;
		try {
			chords = edit && JSON.parse(this.getAttribute("chords") || "null");
		} catch (e) {}
		const top = chords?.length ? 1 : 0;
		const row = (m) => pitches.indexOf(m) + 1 + top;
		const hadFocus = this.contains(document.activeElement);
		this.style.setProperty("--steps", steps);
		this.style.setProperty("--cols", cols);
		this.style.setProperty("--per", steps / this.beats);
		this.style.setProperty("--rows", pitches.length + top);
		if (edit) {
			this.removeAttribute("role");
			this.removeAttribute("aria-label");
		} else {
			this.setAttribute("role", "img");
			this.setAttribute("aria-label", ui("notes_list", { notes: notes.map((n) => this.label(n.midi)).join(", ") || ui("notes_none") }));
		}
		if (!notes.length && !edit) {
			this.innerHTML = `<roll-empty>${ui("no_notes")}</roll-empty>`;
			return;
		}
		const folded = this.hasAttribute("folded");
		// folded, every row says its octave, and a row with keys left out under it says so
		const keyText = (m) => (edit && !this.drums && (folded || m % 12 === 0) ? `${this.label(m)}${Math.floor(m / 12)}` : this.label(m));
		const gap = (m, i) => (folded && !this.drums && pitches[i + 1] != null && m - pitches[i + 1] > 1 ? " gap" : "");
		this.innerHTML =
			pitches.map((m, i) => `<roll-key style="grid-row: ${row(m)}" ${edit && !this.drums && m % 12 === 0 ? "c" : ""}${gap(m, i)} aria-hidden="true">${keyText(m)}</roll-key><roll-lane style="grid-row: ${row(m)}" ${!this.drums && BLACK.includes(m % 12) ? "black" : ""}${gap(m, i)}></roll-lane>`).join("") +
			notes
				.map((n, i) => {
					const span = Math.max(1, Math.min(n.len, cols - n.step));
					const a = edit ? ` tabindex="0" role="button" aria-label="${this.describe(n)}"` : "";
					if (n.mark) return `<roll-note n="${i}" mark="${String(n.mark).replace(/\W/g, "")}" style="grid-row: ${row(n.midi)}; grid-column: ${n.step + 2} / span ${span}"></roll-note>`;
					return `<roll-note n="${i}"${a} style="grid-row: ${row(n.midi)}; grid-column: ${n.step + 2} / span ${span}${n.vel || n.level ? `; opacity: ${0.55 + (n.vel ? n.vel / 127 : n.level) * 0.45}` : ""}">${n.len >= 2 ? this.label(n.midi) : ""}</roll-note>`;
				})
				.join("") +
			(top
				? `<roll-key style="grid-row: 1" chords aria-hidden="true"></roll-key>` +
					chords
						.flatMap((changes, bar) =>
							changes.map((c, k) => {
								const from = bar * steps + c.step;
								const to = bar * steps + (changes[k + 1]?.step ?? steps);
								return from < cols ? `<roll-chord style="grid-row: 1; grid-column: ${from + 2} / span ${Math.max(1, Math.min(to, cols) - from)}" translate="no">${named(c.label)}</roll-chord>` : "";
							}),
						)
						.join("")
				: "") +
			ghosts
				.filter((n) => pitches.includes(n.midi) && n.step < cols)
				.map((n) => `<roll-ghost aria-hidden="true" style="grid-row: ${row(n.midi)}; grid-column: ${n.step + 2} / span ${Math.max(1, Math.min(n.len, cols - n.step))}"></roll-ghost>`)
				.join("") +
			`<roll-head hidden></roll-head>`;
		this._notes = notes;
		this.$notes = [...this.querySelectorAll("roll-note")];
		this.$head = this.querySelector("roll-head");
		this.markSelected(hadFocus);
		this.light();
	}
	/* "E5, bar 1 beat 2, 1 beat": what a note is (octaves as the keys name them: C5 is MIDI 60),
	   in the view (names, midi, chord degrees); for screen readers, and the sketchpad's list */
	describe(n) {
		const steps = this.steps;
		const per = steps / this.beats;
		const bar = Math.floor(n.step / steps) + 1;
		const beat = (n.step % steps) / per + 1;
		const len = n.len / per;
		const name = !this.drums && this.view === "names" ? `${nameOf(n.midi)}${Math.floor(n.midi / 12)}` : this.label(n.midi);
		return ui(len === 1 ? "roll_note_one" : "roll_note", { name, bar, beat: +beat.toFixed(2), len: +len.toFixed(2) });
	}
	markSelected(focus = false) {
		if (!this.$notes) return;
		const s = this.selected;
		this.$notes.forEach((el, i) => {
			el.toggleAttribute("selected", i === s);
			el.querySelector("roll-grip")?.remove();
			if (i === s && this._notes[i].len >= 2) el.append(document.createElement("roll-grip"));
		});
		const el = this.$notes[s];
		if (el && focus) el.focus({ preventScroll: true });
		if (el) this.reveal(el);
	}
	/* scroll the roll up or down so its notes (or, with none, its range) are in the middle */
	centre() {
		if (!this.hasAttribute("edit") || !this._pitches?.length) return;
		const ms = this._notes?.length ? this._notes.map((n) => n.midi) : [this._pitches[0], this._pitches.at(-1)];
		const mid = (Math.max(...ms) + Math.min(...ms)) / 2;
		const rowH = this.scrollHeight / this._pitches.length;
		const y = (this._pitches[0] - mid + 0.5) * rowH;
		this.scrollTop = Math.max(0, y - this.clientHeight / 2);
	}
	/* scroll up or down (only) so a pitch's row shows */
	showPitch(midi) {
		const i = this._pitches?.indexOf(midi) ?? -1;
		if (!this.hasAttribute("edit") || i < 0) return;
		const rowH = this.scrollHeight / this._pitches.length;
		const top = i * rowH;
		if (top < this.scrollTop) this.scrollTop = top;
		else if (top + rowH > this.scrollTop + this.clientHeight) this.scrollTop = top + rowH - this.clientHeight;
	}
	/* scroll the roll (only the roll) so an element shows */
	reveal(el) {
		if (!this.hasAttribute("edit")) return;
		const r = el.getBoundingClientRect();
		const box = this.getBoundingClientRect();
		const keyW = this.querySelector("roll-key")?.offsetWidth || 0;
		if (r.left < box.left + keyW) this.scrollLeft -= box.left + keyW - r.left + 8;
		else if (r.right > box.right) this.scrollLeft += Math.min(r.right - box.right + 8, r.left - box.left - keyW - 8);
		if (r.top < box.top) this.scrollTop -= box.top - r.top;
		else if (r.bottom > box.bottom) this.scrollTop += r.bottom - box.bottom;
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
		// a playing roll that scrolls keeps the playhead in view
		if (step >= 0 && this.hasAttribute("edit") && this.scrollWidth > this.clientWidth) {
			const keyW = this.querySelector("roll-key")?.offsetWidth || 0;
			const colW = (this.scrollWidth - keyW) / this.cols;
			const x = keyW + step * colW;
			if (x < this.scrollLeft + keyW || x > this.scrollLeft + this.clientWidth - colW) this.scrollLeft = x - keyW;
		}
	}

	/* editing */
	indexOf(el) {
		const note = el?.closest?.("roll-note");
		return note && this.contains(note) ? Number(note.getAttribute("n")) : -1;
	}
	select(i) {
		i >= 0 ? this.setAttribute("selected", i) : this.removeAttribute("selected");
		this.dispatchEvent(new CustomEvent("note:select", { bubbles: true, detail: { index: i, note: this._notes?.[i] || null } }));
	}
	change(notes, note) {
		if (note) this._len = note.len; // the next note you add is as long as the last one you touched
		this.dispatchEvent(new CustomEvent("notes:change", { bubbles: true, detail: { notes, note } }));
	}
	/* move a note: by steps, rows (semitones), and length */
	moved(n, { step = 0, midi = 0, len = 0 }) {
		const cols = this.cols;
		const l = Math.max(1, Math.min(n.len + len, cols));
		return { ...n, midi: Math.max(0, Math.min(127, n.midi + midi)), step: Math.max(0, Math.min(cols - l, n.step + step)), len: Math.min(l, cols - Math.max(0, n.step + step)) };
	}
	cell() {
		const lane = this.querySelector("roll-lane");
		const r = lane.getBoundingClientRect();
		return { left: r.left, w: r.width / this.cols, h: r.height };
	}
	onDown(e) {
		if (!this.hasAttribute("edit") || e.button > 0) return;
		const i = this.indexOf(e.target);
		if (i < 0) return;
		const el = this.$notes[i];
		const n = this._notes[i];
		const mode = e.target.closest("roll-grip") ? "len" : "move";
		if (i !== this.selected) this.select(i);
		const { w, h } = this.cell();
		const x0 = e.clientX, y0 = e.clientY;
		let to = n;
		el.setPointerCapture(e.pointerId);
		const move = (ev) => {
			const ds = Math.round((ev.clientX - x0) / w);
			const dr = Math.round((ev.clientY - y0) / h);
			// down a row is the next key shown below: a semitone, or the next that plays when folded
			const rows = this._pitches;
			const target = rows[Math.max(0, Math.min(rows.length - 1, rows.indexOf(n.midi) + dr))];
			const next = mode === "len" ? this.moved(n, { len: ds }) : this.moved(n, { step: ds, midi: target - n.midi });
			if (next.midi !== to.midi) this.dispatchEvent(new CustomEvent("notes:play", { bubbles: true, detail: { midi: [next.midi], duration: 250, hidden: true } }));
			to = next;
			el.style.gridRow = this._pitches.indexOf(to.midi) + 1 || el.style.gridRow;
			el.style.gridColumn = `${to.step + 2} / span ${to.len}`;
		};
		const up = () => {
			el.removeEventListener("pointermove", move);
			el.removeEventListener("pointerup", up);
			el.removeEventListener("pointercancel", up);
			this._dragged = to !== n;
			if (to.midi !== n.midi || to.step !== n.step || to.len !== n.len) this.change(this._notes.map((x, j) => (j === i ? to : x)), to);
		};
		el.addEventListener("pointermove", move);
		el.addEventListener("pointerup", up);
		el.addEventListener("pointercancel", up);
	}
	onClick(e) {
		if (!this.hasAttribute("edit")) return;
		const lane = e.target.closest?.("roll-lane");
		if (!lane) return;
		// a tap away from the selected note lets go of it; the next one adds
		if (this.selected >= 0) return this.select(-1);
		const { left, w } = this.cell();
		const midi = this._pitches[Number(lane.style.gridRow) - 1];
		const step = Math.max(0, Math.min(this.cols - 1, Math.floor((e.clientX - left) / w)));
		const len = Math.min(this._len || this.steps / this.beats, this.cols - step);
		const note = { midi, step, len };
		this.dispatchEvent(new CustomEvent("notes:play", { bubbles: true, detail: { midi: [midi], duration: 300, hidden: true } }));
		this.change([...this._notes, note], note);
	}
	onKey(e) {
		if (!this.hasAttribute("edit") || e.ctrlKey || e.metaKey || e.altKey) return;
		const i = this.indexOf(e.target);
		if (i < 0) return;
		const n = this._notes[i];
		const k = e.key;
		let to = null;
		if (k === "ArrowUp" || k === "ArrowDown") to = this.moved(n, { midi: (k === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 12 : 1) });
		else if (k === "ArrowLeft" || k === "ArrowRight") to = this.moved(n, e.shiftKey ? { len: k === "ArrowRight" ? 1 : -1 } : { step: k === "ArrowRight" ? 1 : -1 });
		else if (k === "Delete" || k === "Backspace") {
			e.preventDefault();
			e.stopPropagation();
			return this.change(this._notes.filter((_, j) => j !== i), null);
		} else if (k === "Escape") {
			this.select(-1);
			return e.target.blur();
		} else return;
		e.preventDefault();
		e.stopPropagation();
		if (to.midi !== n.midi) this.dispatchEvent(new CustomEvent("notes:play", { bubbles: true, detail: { midi: [to.midi], duration: 250, hidden: true } }));
		this.change(this._notes.map((x, j) => (j === i ? to : x)), to);
	}
}
