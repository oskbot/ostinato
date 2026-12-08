/*
  <sketch-pad link></sketch-pad>

  The sketchpad: record a few bars from whatever plays in the dock (the
  keys on screen, computer keys, a MIDI keyboard: anything that sends
  noteon / noteoff), see them as a piano roll, fix them by touch or by
  keyboard, play them back, and send them as a link. One clip
  (src/lib/music/clip.js): notes in time, tempo, metre, the instrument.
  A link with more clips opens its first here; the others, and any options
  this version doesn't know, go back out untouched when it's saved.

  Attributes:
    clip     a clip as its link text, "1/90/4.4/4/p0/0-16-57.60.64/…" (see /docs/clips)
    link     read the clip from the page's address (#1/…) and keep the address
             up to date as you change it, so the address is always the link
    bpm      tempo for a new recording (default 90)
  Reflects: counting (the count-in), recording, playing, fresh (opened from a link, not played yet),
           view="fall" (the notes falling onto the keys instead of the roll; the switch is in its tools)

  Events: clip:change { clip, text } on every change.
  Listens on document: noteon / noteoff (not demo notes) while recording.
  Plays through the page's <piano-audio> when there is one, else on its own.

  Keys, with focus in the pad: Ctrl/⌘+Z undoes. On a note in the roll, see
  <piano-roll edit>. Letter keys stay the piano's.
*/
import { encode, decode, tidy, quantise, beatOf, timed, MAX_BARS, MAX_LINK, VEL } from "../music/clip.js";
import { engine } from "../band/sounds.js";
import { icon } from "./icons.js";
import { ui } from "../i18n/index.js";
import "./piano-roll.js";

const DRAFT = "ostinato:sketch";
const COUNT_KEYS = [76, 77]; // GM hi and low wood block: the count-in and the click

const STYLE = `
sketch-pad { display: flex; flex-direction: column; gap: 0.4rem; min-height: 0; min-width: 0; }
sketch-pad sketch-bar, sketch-pad sketch-tools { display: flex; gap: 0.4rem; align-items: center; min-width: 0; }
sketch-pad sketch-bar button { flex: 1 1 auto; min-width: 0; min-height: 3rem; display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; padding: 0 0.6rem; border: 1px solid var(--color-border, #0003); border-radius: var(--radius, 0.5rem); background: var(--color-bg, #f4f4f4); color: inherit; font-weight: 600; white-space: nowrap; overflow: hidden; }
sketch-pad sketch-bar button span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
sketch-pad sketch-bar button[name="record"] svg { color: #d22; }
/* the button that matters now: Record on an empty pad and while it records, else Play */
sketch-pad[empty] sketch-bar button[name="record"], sketch-pad:not([empty], [recording], [counting]) sketch-bar button[name="play"], sketch-pad:is([recording], [counting]) sketch-bar button[name="record"] { background: var(--color-accent, teal); color: var(--color-on-accent, white); border-color: transparent; }
sketch-pad:is([recording], [counting]) sketch-bar button[name="record"] svg { color: inherit; }
@media (max-width: 24rem) { sketch-pad sketch-bar { gap: 0.25rem; } sketch-pad sketch-bar button { flex-basis: auto; padding: 0 0.25rem; gap: 0.2rem; font-size: 0.9rem; } }
/* what to do now: one line, two on a small phone, always that much room so nothing moves */
sketch-pad > output { display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; height: 1.3em; font-size: 0.85rem; line-height: 1.3; color: var(--color-text-info, gray); }
@media (max-width: 24rem) { sketch-pad > output { -webkit-line-clamp: 2; height: 2.6em; } }
/* one band: tempo, or the selected note's tools in its place; undo and the list on the right */
sketch-pad sketch-tools { justify-content: space-between; }
sketch-pad sketch-tools > span { display: flex; gap: 0.25rem; align-items: center; min-width: 0; }
sketch-pad sketch-tools [hidden] { display: none !important; }
sketch-pad sketch-tools button { flex: none; width: 2.75rem; height: 2.75rem; padding: 0; border: 1px solid var(--color-border, #0002); border-radius: var(--radius, 0.5rem); background: none; color: inherit; }
sketch-pad sketch-tools button:disabled { opacity: 0.35; }
sketch-pad sketch-tempo { display: flex; align-items: center; gap: 0.25rem; }
sketch-pad sketch-tempo > span { font-size: 0.85rem; color: var(--color-text-info, gray); }
sketch-pad sketch-tempo output { min-width: 3.4rem; text-align: center; font-variant-numeric: tabular-nums; font-weight: 600; }
sketch-pad sketch-tempo output small { font-weight: 400; font-size: 0.75em; color: var(--color-text-info, gray); }
@media (max-width: 30rem) { sketch-pad sketch-tempo > span { display: none; } }
/* a small phone: the tempo is just its number, so the view switch, undo and the list still fit */
@media (max-width: 22rem) { sketch-pad sketch-tools, sketch-pad sketch-tools > span { gap: 0.15rem; } sketch-pad sketch-tempo { gap: 0; } sketch-pad sketch-tempo output { min-width: 1.8rem; } sketch-pad sketch-tempo output small { display: none; } sketch-pad sketch-tools button { width: 44px; height: 44px; } }
sketch-pad sketch-stage { position: relative; flex: 1 1 0; min-height: 3.5rem; display: flex; flex-direction: column; }
sketch-pad sketch-stage piano-roll { flex: 1 1 0; min-height: 0; }
/* the other view of the same clip: it takes the roll's box, so switching moves nothing */
sketch-pad sketch-stage note-fall { flex: 1 1 0; min-height: 0; }
/* as the page's tool, its columns run edge to edge like the keys under them */
sketch-pad[data-slot="tool"] sketch-stage note-fall { margin-inline: calc(-1 * var(--band-pad-x, 0px)); }
sketch-pad sketch-stage [hidden] { display: none; }
sketch-pad sketch-tools button[aria-pressed="true"] { background: var(--color-bg-2, #0001); }
sketch-pad sketch-count { position: absolute; inset: 0; z-index: 4; display: grid; place-items: center; pointer-events: none; font-size: clamp(4rem, 20vmin, 9rem); font-weight: 800; font-variant-numeric: tabular-nums; color: var(--color-accent, teal); text-shadow: 0 0 0.5rem var(--color-bg, white); }
sketch-pad sketch-count[hidden] { display: none; }
sketch-pad sketch-count[beat] { animation: sketch-beat 0.25s ease-out; }
@keyframes sketch-beat { from { transform: scale(1.25); opacity: 0.6; } }
@media (prefers-reduced-motion: reduce) { sketch-pad sketch-count[beat] { animation: none; } }
sketch-pad sketch-tools button[aria-expanded="true"] { background: var(--color-bg-2, #0001); }
sketch-pad sketch-list { flex: 0 1 auto; max-height: 45%; overflow: auto; overscroll-behavior: contain; }
sketch-pad sketch-list[hidden] { display: none; }
sketch-pad sketch-list ol { margin: 0; padding: 0; list-style: none; }
sketch-pad sketch-list li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem; margin: 0 0 0.4rem; }
sketch-pad sketch-list li span { flex: 1 1 12rem; }
sketch-pad sketch-list li button, sketch-pad sketch-list > button { min-width: 2.75rem; min-height: 2.75rem; border: 1px solid var(--color-border, #0002); border-radius: var(--radius, 0.5rem); background: none; color: inherit; }
sketch-pad sketch-list li[selected] span { font-weight: 600; }
`;

/* the dock's view, as a pitch range: from its first key on screen across its white keys */
const dockRange = () => {
	const app = document.querySelector("piano-app");
	const from = Number(app?.getAttribute("from"));
	const keys = Number(app?.getAttribute("keys"));
	if (!from || !keys) return null;
	return { low: from, high: Math.min(127, from + Math.ceil((keys * 12) / 7) - 1) };
};

export default class SketchPad extends HTMLElement {
	static get observedAttributes() {
		return ["clip"];
	}
	constructor() {
		super();
		this.undos = [];
		this.selected = -1;
		this.clip = tidy({ bars: 2 });
		this.rest = { others: [], extra: [] };
	}
	/* the whole link: this clip, then the ones it came with, as they came */
	get text() {
		const { others, extra, bars } = this.rest;
		return encode([this.clip, ...others], { extra, bars: others.length ? bars : undefined });
	}
	/* a link came in: this pad edits its first clip and keeps the rest */
	adopt(clips) {
		this.clip = clips[0];
		this.rest = { others: clips.slice(1), extra: clips.extra || [], bars: clips.bars };
	}
	get bpm() {
		return Number(this.getAttribute("bpm")) || 90;
	}
	connectedCallback() {
		if (!document.getElementById("sketch-pad-style")) {
			const s = document.createElement("style");
			s.id = "sketch-pad-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		if (!this.$roll) this.build();
		this._onNote = (e) => this.onNote(e);
		this._onHash = () => this.fromAddress();
		document.addEventListener("noteon", this._onNote, true);
		document.addEventListener("noteoff", this._onNote, true);
		window.addEventListener("hashchange", this._onHash);
		this._onAdd = (e) => this.addNotes(e.detail || {});
		document.addEventListener("clip:add", this._onAdd);
		this.load();
	}
	disconnectedCallback() {
		this.stopAll();
		document.removeEventListener("noteon", this._onNote, true);
		document.removeEventListener("noteoff", this._onNote, true);
		window.removeEventListener("hashchange", this._onHash);
		document.removeEventListener("clip:add", this._onAdd);
	}
	attributeChangedCallback(name, before, after) {
		if (this.isConnected && this.$roll && before !== after) this.load();
	}
	build() {
		this.innerHTML = `
			<sketch-bar>
				<button type="button" name="record" aria-pressed="false">${icon("record")}<span>${ui("sketch_record")}</span></button>
				<button type="button" name="play" aria-pressed="false">${icon("play")}<span>${ui("sketch_play")}</span></button>
				<button type="button" name="share">${icon("share")}<span>${ui("sketch_share")}</span></button>
			</sketch-bar>
			<output role="status" aria-live="polite"></output>
			<sketch-tools>
				<sketch-tempo role="group" aria-label="${ui("sketch_tempo")}">
					<span aria-hidden="true">${ui("sketch_tempo")}</span>
					<button type="button" name="slower" aria-label="${ui("slower")}" title="${ui("slower")}">${icon("minus")}</button>
					<output name="bpm" aria-live="polite"></output>
					<button type="button" name="faster" aria-label="${ui("faster")}" title="${ui("faster")}">${icon("plus")}</button>
				</sketch-tempo>
				<span name="note" hidden>
					<button type="button" name="shorter" aria-label="${ui("sketch_shorter")}" title="${ui("sketch_shorter")}">${icon("shorter")}</button>
					<button type="button" name="longer" aria-label="${ui("sketch_longer")}" title="${ui("sketch_longer")}">${icon("longer")}</button>
					<button type="button" name="delete" aria-label="${ui("sketch_delete")}" title="${ui("sketch_delete")}">${icon("trash")}</button>
				</span>
				<span>
					<button type="button" name="view" aria-pressed="false" aria-label="${ui("sketch_view_fall")}" title="${ui("sketch_view_fall")}">${icon("fall")}</button>
					<button type="button" name="undo" aria-label="${ui("sketch_undo")}" title="${ui("sketch_undo")}" aria-keyshortcuts="Control+Z Meta+Z">${icon("undo")}</button>
					<button type="button" name="list" aria-expanded="false" aria-controls="${(this._id ||= "sketch-list-" + Math.random().toString(36).slice(2, 8))}">${icon("list")}</button>
				</span>
			</sketch-tools>
			<sketch-stage>
				<piano-roll edit rows="pitch"></piano-roll>
				<note-fall direction="down" hidden></note-fall>
				<sketch-count hidden aria-hidden="true"></sketch-count>
			</sketch-stage>
			<sketch-list id="${this._id}" hidden><ol></ol><button type="button" name="add">${ui("sketch_add")}</button></sketch-list>`;
		const $ = (s) => this.querySelector(s);
		this.$record = $('[name="record"]');
		this.$play = $('[name="play"]');
		this.$share = $('[name="share"]');
		this.$bpm = $('output[name="bpm"]');
		this.$tempo = $("sketch-tempo");
		this.$noteTools = $('span[name="note"]');
		this.$status = $(":scope > output");
		this.$roll = $("piano-roll");
		this.$fall = $("note-fall");
		this.$view = $('[name="view"]');
		this.$view.addEventListener("click", () => this.setView(this.$fall.hidden ? "fall" : "roll"));
		this.$count = $("sketch-count");
		this.$listBtn = $('[name="list"]');
		this.$listBox = $("sketch-list");
		this.$list = $("ol");
		this.$record.addEventListener("click", () => (this.recording || this.counting ? this.stopRecording() : this.record()));
		this.$play.addEventListener("click", () => (this.playing ? this.stopPlaying() : this.play()));
		this.$share.addEventListener("click", () => this.share());
		$('[name="undo"]').addEventListener("click", () => this.undo());
		$('[name="shorter"]').addEventListener("click", () => this.editSelected({ len: -1 }));
		$('[name="longer"]').addEventListener("click", () => this.editSelected({ len: 1 }));
		$('[name="delete"]').addEventListener("click", () => this.editSelected(null));
		$('[name="add"]').addEventListener("click", () => this.addNote());
		this.$listBtn.addEventListener("click", () => {
			const open = this.$listBox.hidden;
			this.$listBox.hidden = !open;
			this.$listBtn.setAttribute("aria-expanded", String(open));
		});
		const tempo = (by) => this.set({ ...this.clip, bpm: Math.max(40, Math.min(200, this.clip.bpm + by)) });
		$('[name="slower"]').addEventListener("click", () => tempo(-5));
		$('[name="faster"]').addEventListener("click", () => tempo(5));
		this.$roll.addEventListener("notes:change", (e) => {
			e.stopPropagation();
			this.set({ ...this.clip, notes: e.detail.notes }, e.detail.note);
		});
		this.$roll.addEventListener("note:select", (e) => {
			this.selected = e.detail.index;
			this.showTools();
			this.showList();
		});
		this.$list.addEventListener("click", (e) => this.onListClick(e));
		this.addEventListener("keydown", (e) => {
			if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && !e.target.closest("input")) {
				e.preventDefault();
				this.undo();
			}
		});
	}

	/* where the clip comes from: the address, the attribute, your last sketch, or nothing yet */
	load() {
		if (this.hasAttribute("link") && this.fromAddress()) return;
		const own = decode(this.getAttribute("clip"));
		let draft = null;
		try {
			draft = this.hasAttribute("link") && decode(localStorage.getItem(DRAFT));
		} catch (e) {}
		const clip = own || draft;
		clip ? this.adopt(clip) : (this.clip = tidy({ bpm: this.bpm, bars: 2 }));
		this.show(true);
		this.say(clip ? "sketch_recorded" : "sketch_hint");
	}
	fromAddress() {
		const h = location.hash;
		if (!h || h.length < 2) return false;
		if (this.hasAttribute("link") && decodeURIComponent(h.slice(1)) === this._written) return true;
		const clips = decode(h);
		this.stopAll();
		if (!clips) {
			this.clip = tidy({ bpm: this.bpm, bars: 2 });
			this.rest = { others: [], extra: [] };
			this.show();
			this.say("sketch_bad_link");
			return true;
		}
		this.undos = [];
		this.adopt(clips);
		this.selected = -1;
		this._written = this.text;
		this.toggleAttribute("fresh", true);
		this.show(true);
		this.say("sketch_opened", { bars: this.clip.bars, n: this.clip.notes.length });
		return true;
	}
	say(key, vars) {
		const c = this.clip;
		this.$status.value = ui(key, { n: c.notes.length, bars: c.bars, max: MAX_BARS, ...vars });
	}

	/* a change: remember the last one for undo, show it, keep it */
	set(clip, note) {
		const before = encode(this.clip);
		const next = tidy(clip);
		if (encode(next) === before) return this.show();
		if (this.hasAttribute("fresh")) {
			this.removeAttribute("fresh");
			this.say("sketch_recorded", { n: next.notes.length, bars: next.bars });
		}
		this.undos.push(before);
		if (this.undos.length > 100) this.undos.shift();
		this.clip = next;
		this.selected = note ? next.notes.findIndex((n) => n.midi === note.midi && n.step === note.step) : -1;
		this.save();
		this.show();
	}
	save() {
		const text = this.text;
		try {
			localStorage.setItem(DRAFT, text);
		} catch (e) {}
		if (this.hasAttribute("link")) {
			this._written = text;
			// keep SvelteKit's (or anyone's) history state; only the hash changes
			history.replaceState(history.state, "", `${location.pathname}${location.search}#${text}`);
		}
		this.dispatchEvent(new CustomEvent("clip:change", { bubbles: true, detail: { clip: this.clip, text } }));
	}
	undo() {
		if (this.recording || this.counting || !this.undos.length) return;
		this.clip = decode(this.undos.pop())[0];
		this.selected = -1;
		this.save();
		this.show();
		this.say("sketch_undone");
	}
	editSelected(by) {
		const i = this.selected;
		const n = this.clip.notes[i];
		if (!n) return;
		if (!by) return this.set({ ...this.clip, notes: this.clip.notes.filter((_, j) => j !== i) }, null);
		const to = this.$roll.moved(n, by);
		this.set({ ...this.clip, notes: this.clip.notes.map((x, j) => (j === i ? to : x)) }, to);
	}
	/*
	  clip:add { midi } or { notes, at }: notes from elsewhere (a favourite, say) join the clip.
	  midi: a chord, held a bar. notes: [{ midi, step, len, vel? }] from step 0. at: "end"
	  (default: in a new bar after the last) or "selected" (from the selected note's bar).
	*/
	addNotes({ midi, notes, at = "end" } = {}) {
		if (this.recording || this.counting) return;
		const c = this.clip;
		const add = notes || (midi || []).map((m) => ({ midi: m, step: 0, len: c.steps }));
		if (!add.length) return;
		const sel = c.notes[this.selected];
		const last = Math.max(0, ...c.notes.map((n) => n.step + n.len));
		const from = at === "selected" && sel ? Math.floor(sel.step / c.steps) * c.steps : c.notes.length ? Math.ceil(last / c.steps) * c.steps : 0;
		const moved = add.map((n) => ({ ...n, step: n.step + from }));
		const bars = Math.max(c.bars, Math.ceil(Math.max(...moved.map((n) => n.step + n.len)) / c.steps));
		if (bars > MAX_BARS) return this.say("sketch_full");
		this.set({ ...c, bars, notes: [...c.notes, ...moved] });
		requestAnimationFrame(() => this.$roll.centre());
	}
	addNote() {
		const c = this.clip;
		const last = c.notes.at(-1);
		const total = c.steps * c.bars;
		const step = last ? Math.min(total - 1, last.step + last.len) : 0;
		const note = { midi: last?.midi ?? 60, step, len: Math.min(c.steps / c.beats, total - step) };
		this.set({ ...c, notes: [...c.notes, note] }, note);
		this.focusList("up");
	}

	/* what you see */
	range() {
		const dock = dockRange() || { low: 57, high: 72 };
		const ms = this.clip.notes.map((n) => n.midi);
		// while you play, the keys you can see; then the music, a row of air above and below
		if (!ms.length || this.recording || this.counting) return dock;
		let low = Math.min(...ms) - 1, high = Math.max(...ms) + 1;
		const MIN = 8; // rows: a lone note doesn't get one huge row
		if (high - low + 1 < MIN) {
			low -= Math.floor((MIN - (high - low + 1)) / 2);
			high = low + MIN - 1;
		}
		return { low: Math.max(0, low), high: Math.min(127, high) };
	}
	/* the roll or the notes falling onto the keys: one clip, two views in one box */
	setView(view) {
		const fall = view === "fall";
		this.$fall.hidden = !fall;
		this.$roll.hidden = fall;
		this.$view.setAttribute("aria-pressed", String(fall));
		fall ? this.setAttribute("view", "fall") : this.removeAttribute("view");
		if (fall) this.selected = -1;
		this.show();
	}
	/* the falling view: the clip coming down (looped far enough ahead), or, while recording, what you play rising */
	showFall(ms) {
		if (this.$fall.hidden) return;
		const f = this.$fall;
		if (this.recording || this.counting) {
			f.setAttribute("direction", "up");
			f.notes = [...(this.played || []), ...[...(this.held || [])].map(([midi, h]) => ({ midi, on: h.on, vel: h.vel }))];
			f.time = ms;
			return;
		}
		f.setAttribute("direction", "down");
		const c = this.clip;
		const loop = this.timeOf(c.steps * c.bars) * 1000;
		if (this._fallFor !== this.clip) {
			this._fallFor = this.clip;
			const once = timed(c);
			const copies = Math.ceil(5000 / loop) + 1;
			this._fallNotes = Array.from({ length: copies }, (_, i) => once.map((n) => ({ ...n, on: n.on + i * loop, off: n.off + i * loop }))).flat();
			f.notes = this._fallNotes;
		}
		f.time = ms == null ? 0 : ms % loop;
	}
	/* centre: scroll the roll to the notes (after a recording, or a clip that just came in) */
	show(centre = false) {
		const c = this.clip;
		const r = this.range();
		this.$roll.setAttribute("steps", c.steps);
		this.$roll.setAttribute("beats", c.beats);
		this.$roll.setAttribute("bars", c.bars);
		this.$roll.setAttribute("low", r.low);
		this.$roll.setAttribute("high", r.high);
		// the whole clip in view; while you record, the rows stay put
		this.$roll.toggleAttribute("fit", !this.recording && !this.counting);
		this.selected >= 0 ? this.$roll.setAttribute("selected", this.selected) : this.$roll.removeAttribute("selected");
		this.$roll.setAttribute("notes", JSON.stringify(c.notes));
		this.$bpm.innerHTML = `${c.bpm} <small>bpm</small>`;
		this.toggleAttribute("empty", !c.notes.length);
		this.showTools();
		this.showList();
		if (!this.playing) this.showFall(this.recording || this.counting ? 0 : null);
		if (centre) requestAnimationFrame(() => this.$roll.centre());
	}
	showTools() {
		const busy = this.recording || this.counting;
		const none = this.selected < 0 || busy;
		this.querySelector('[name="undo"]').disabled = busy || !this.undos.length;
		// a selected note's tools take the tempo's place; focus goes along if it was there
		const had = this.$tempo.contains(document.activeElement) || this.$noteTools.contains(document.activeElement);
		this.$noteTools.hidden = none;
		this.$tempo.hidden = !none;
		if (had) (none ? this.$tempo : this.$noteTools).querySelector("button").focus();
		this.$tempo.querySelectorAll("button").forEach((b) => (b.disabled = busy));
		this.$play.disabled = busy || !this.clip.notes.length;
		this.$share.disabled = busy || !this.clip.notes.length;
	}
	showList() {
		const notes = this.clip.notes;
		this.$listBtn.setAttribute("aria-label", ui("sketch_list", { n: notes.length }));
		this.$listBtn.title = this.$listBtn.getAttribute("aria-label");
		const b = (name, label, glyph) => `<button type="button" name="${name}" aria-label="${label}" title="${label}">${glyph}</button>`;
		this.$list.innerHTML = notes
			.map((n, i) => {
				const what = this.$roll.describe(n);
				return `<li n="${i}"${i === this.selected ? " selected" : ""}><span>${what}</span>${b("up", ui("sketch_higher", { note: what }), icon("up"))}${b("down", ui("sketch_lower", { note: what }), icon("down"))}${b("earlier", ui("sketch_earlier", { note: what }), icon("left"))}${b("later", ui("sketch_later", { note: what }), icon("right"))}${b("shorter", ui("sketch_shorter_note", { note: what }), icon("shorter"))}${b("longer", ui("sketch_longer_note", { note: what }), icon("longer"))}${b("delete", ui("sketch_delete_note", { note: what }), icon("trash"))}</li>`;
			})
			.join("");
	}
	onListClick(e) {
		const btn = e.target.closest("button");
		const li = btn?.closest("li");
		if (!li) return;
		this.selected = Number(li.getAttribute("n"));
		const name = btn.name;
		const by = { up: { midi: 1 }, down: { midi: -1 }, earlier: { step: -1 }, later: { step: 1 }, shorter: { len: -1 }, longer: { len: 1 } }[name];
		this.editSelected(by || null);
		this.focusList(by ? name : null);
	}
	/* after a change from the list, focus stays on the same button of the same note */
	focusList(name) {
		const li = this.$list.querySelector(`li[n="${this.selected}"]`);
		(li?.querySelector(`[name="${name}"]`) || li?.querySelector("button") || this.$listBtn).focus();
	}

	/* sound: through the page's piano-audio when there is one (its volume, reverb and limiter) */
	audio() {
		const pa = document.querySelector("piano-audio");
		const ctx = pa?.audioContext || (this.ownCtx ||= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }));
		if (ctx !== this.ctx) {
			this.ctx = ctx;
			this.out = ctx.createGain();
			if (pa?.mainGainNode) this.out.connect(pa.mainGainNode);
			else {
				const master = ctx.createGain();
				master.gain.value = 0.3;
				this.out.connect(master).connect(ctx.destination);
			}
			this.sound = engine(ctx, this.out);
		}
		ctx.resume();
		this.out.gain.cancelScheduledValues(ctx.currentTime);
		this.out.gain.setValueAtTime(1, ctx.currentTime);
		return ctx;
	}
	/* when audio time t is heard, in performance.now() time */
	perfOf(t) {
		const ts = this.ctx.getOutputTimestamp?.();
		if (ts && ts.performanceTime > 0) return ts.performanceTime + (t - ts.contextTime) * 1000;
		return performance.now() + (t - this.ctx.currentTime + (this.ctx.outputLatency || this.ctx.baseLatency || 0)) * 1000;
	}
	get stepSec() {
		return (60 / this.clip.bpm) * (this.clip.beats / this.clip.steps);
	}
	/* seconds from the start to step n of a loop that keeps going: swing moves the off-beats */
	timeOf(n) {
		const c = this.clip;
		const total = c.steps * c.bars;
		const loops = Math.floor(n / total);
		return (60 / c.bpm) * (loops * c.beats * c.bars + beatOf(n % total, c));
	}
	loop(fn) {
		this.timer = setInterval(fn, 25);
		fn();
		const frame = () => {
			if (!this.playing && !this.recording && !this.counting) return;
			this.frame();
			this.raf = requestAnimationFrame(frame);
		};
		this.raf = requestAnimationFrame(frame);
	}
	stopAll() {
		clearInterval(this.timer);
		cancelAnimationFrame(this.raf);
		if (this.out && this.ctx) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
		for (const a of ["playing", "recording", "counting"]) {
			this[a] = false;
			this.removeAttribute(a);
		}
		this.$count.hidden = true;
		this.$roll.removeAttribute("step");
		if (this.$fall) this.showFall(null);
		this.press(this.$play, false, "play", "sketch_play");
		this.press(this.$record, false, "record", "sketch_record");
		this.showTools();
	}

	/* a toggle button: pressed or not, its icon and its word */
	press($b, on, glyph, word) {
		$b.setAttribute("aria-pressed", String(on));
		$b.innerHTML = `${icon(glyph)}<span>${ui(word)}</span>`;
	}

	/* play: the clip loops until Stop */
	play() {
		if (!this.clip.notes.length) return;
		this.stopAll();
		this.removeAttribute("fresh");
		const ctx = this.audio();
		const c = this.clip;
		const total = c.steps * c.bars;
		const byStep = Map.groupBy(c.notes, (n) => n.step);
		this.t0 = ctx.currentTime + 0.08;
		this.next = 0;
		this.playing = true;
		this.toggleAttribute("playing", true);
		this.press(this.$play, true, "stop", "sketch_stop");
		this.showTools();
		const sec = this.stepSec;
		this.loop(() => {
			while (this.t0 + this.timeOf(this.next) < ctx.currentTime + 0.12) {
				const t = this.t0 + this.timeOf(this.next);
				for (const n of byStep.get(this.next % total) || []) {
					// our own synths (c.sound) play as their GM program here, like on any player without them
					const level = (n.vel ?? VEL) / 127;
					if (c.drums) this.sound.drum(n.midi, t, level);
					else this.sound.note(c.program, n.midi, t, n.len * sec * 0.95, level);
				}
				this.next++;
			}
		});
	}
	stopPlaying() {
		this.stopAll();
	}

	/* record: a bar of clicks to count in, then what you play, on a click, until Stop (or MAX_BARS) */
	record() {
		this.stopAll();
		this.removeAttribute("fresh");
		const ctx = this.audio();
		const pa = document.querySelector("piano-audio");
		const bpm = this.clip.bpm || this.bpm;
		this._before = this.clip;
		// what the dock plays on: a GM program, the drum kit, or one of our synths by name
		const id = pa?.selectedSoundId || "";
		const gm = id.match(/^gm-(\d+)$/);
		const { beats, steps, swing } = this.clip;
		this.clip = tidy({ bpm, beats, steps, swing, bars: 1, program: gm ? Number(gm[1]) : 0, drums: id === "gm-drums", sound: !gm && id && id !== "gm-drums" ? id : null });
		this.selected = -1;
		const beat = 60 / bpm;
		this.t0 = ctx.currentTime + 0.12;
		this.down = this.t0 + beats * beat; // the first downbeat, after a bar of clicks
		this.downPerf = this.perfOf(this.down);
		this.held = new Map();
		this.played = [];
		this.nextBeat = 0;
		this.counting = true;
		this.toggleAttribute("counting", true);
		this.press(this.$record, true, "stop", "sketch_stop");
		this.say("sketch_count");
		this.show(true);
		this.loop(() => {
			// the count-in, then a soft click on every beat
			while (this.t0 + this.nextBeat * beat < ctx.currentTime + 0.12) {
				const k = this.nextBeat;
				const counting = k < beats;
				this.sound.drum(COUNT_KEYS[k % beats ? 1 : 0], this.t0 + k * beat, counting ? 0.9 : 0.4);
				this.nextBeat++;
			}
		});
	}
	onNote(e) {
		if (!this.recording && !this.counting) return;
		const d = e.detail;
		if (!d || d.demo || d.midi == null) return;
		const at = performance.now() - this.downPerf;
		const midi = Number(d.midi);
		const was = this.held.get(midi);
		if (was) this.played.push({ midi, on: was.on, off: at, vel: was.vel });
		this.held.delete(midi);
		if (e.type === "noteon") this.held.set(midi, { on: at, vel: Number(d.velocity) || VEL });
		this._lastMidi = midi;
		this.drawTake(at);
		this.showFall(at);
	}
	/* what's been played so far, as the clip */
	take(at) {
		const c = this.clip;
		const all = [...this.played, ...[...this.held].map(([midi, h]) => ({ midi, on: h.on, off: Math.max(at, h.on + 1), vel: h.vel }))];
		const steps = Math.max(0, at / (this.stepSec * 1000));
		const bars = Math.min(MAX_BARS, Math.max(1, Math.ceil((steps + 0.001) / c.steps)));
		return { ...c, bars, notes: quantise(all, c) };
	}
	drawTake(at) {
		if (!this.recording) return;
		const c = tidy(this.take(at));
		if (encode(c) === this._drawn) return;
		this._drawn = encode(c);
		this.clip = c;
		this.$roll.setAttribute("bars", c.bars);
		this.$roll.setAttribute("notes", JSON.stringify(c.notes));
		// what you just played is on screen, even off the dock's range
		if (this._lastMidi != null) this.$roll.showPitch(this._lastMidi);
	}
	frame() {
		const now = performance.now();
		if (this.counting || this.recording) {
			const at = now - this.downPerf;
			const beatMs = (60 / this.clip.bpm) * 1000;
			if (at < 0) {
				const n = String(this.clip.beats - Math.floor(-at / beatMs));
				this.$count.hidden = false;
				if (this.$count.textContent !== n && Number(n) >= 1) {
					this.$count.textContent = n;
					this.$count.removeAttribute("beat");
					void this.$count.offsetWidth;
					this.$count.setAttribute("beat", "");
				}
				return;
			}
			if (this.counting) {
				this.counting = false;
				this.recording = true;
				this.removeAttribute("counting");
				this.toggleAttribute("recording", true);
				this.$count.hidden = true;
				this.say("sketch_recording");
			}
			const step = Math.floor(at / (this.stepSec * 1000));
			if (step >= MAX_BARS * this.clip.steps) return this.stopRecording(true);
			this.showFall(at);
			if (String(step) !== this.$roll.getAttribute("step")) {
				this.drawTake(at);
				this.$roll.setAttribute("step", step);
			}
			return;
		}
		if (this.playing) {
			const total = this.clip.steps * this.clip.bars;
			const heard = this.ctx.currentTime - (this.ctx.outputLatency || 0);
			const step = Math.floor((heard - this.t0) / this.stepSec);
			this.$roll.setAttribute("step", step < 0 ? -1 : step % total);
			this.showFall(Math.max(0, heard - this.t0) * 1000);
		}
	}
	stopRecording(full = false) {
		const was = this.recording;
		const at = performance.now() - this.downPerf;
		const take = was ? this.take(at) : null;
		this.stopAll();
		if (!take || !take.notes.length) {
			this.clip = this._before;
			this.show();
			return this.say("sketch_nothing");
		}
		// stopped just after a barline, with nothing in the new bar: leave that bar out
		const stepMs = this.stepSec * 1000;
		const per = take.steps / take.beats;
		const into = (at / stepMs) % take.steps;
		const lastBar = take.bars - 1;
		if (take.bars > 1 && into < per && !take.notes.some((n) => n.step >= lastBar * take.steps)) take.bars--;
		this.clip = this._before;
		this.set(take);
		requestAnimationFrame(() => this.$roll.centre());
		this.say(full ? "sketch_full" : "sketch_recorded");
	}

	/* share: the native share sheet where there is one, else copy the link */
	async share() {
		if (!this.clip.notes.length) return;
		const text = this.text;
		if (text.length + 1 > MAX_LINK) return this.say("sketch_too_long");
		const base = this.hasAttribute("link") ? location.href.split("#")[0] : new URL(this.getAttribute("share-to") || "/tools/sketchpad", location.href).href;
		const url = `${base}#${text}`;
		try {
			if (navigator.share && matchMedia("(pointer: coarse)").matches) {
				await navigator.share({ title: ui("sketch_share_title"), url });
				return;
			}
		} catch (e) {
			if (e?.name === "AbortError") return;
		}
		try {
			await navigator.clipboard.writeText(url);
			this.say("sketch_copied");
		} catch (e) {
			this.say("sketch_copy_failed");
		}
	}
}
