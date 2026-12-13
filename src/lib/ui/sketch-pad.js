/*
  <sketch-pad link></sketch-pad>

  The sketchpad: record a few bars from whatever plays in the dock (the
  keys on screen, computer keys, a MIDI keyboard: anything that sends
  noteon / noteoff), see them as a piano roll, fix them by touch or by
  keyboard, play them back, and send them as a link. One clip
  (src/lib/music/clip.js): notes in time, tempo, metre, the instrument.
  A link with more clips opens its first here to edit; the others play along with
  it (each looping on its own length), and they and any options this version
  doesn't know go back out untouched when it's saved.

  Attributes:
    clip     a clip as its link text, "1/90/4.4/4/p0/0-16-57.60.64/…" (see /docs/clips)
    link     read the clip from the page's address (#1/…) and keep the address
             up to date as you change it, so the address is always the link
    bpm      tempo for a new recording (default 90)
    simple   the simple editor: your tune as a lane, one drum row, Play, Undo, Save, and More for the
             whole pad on the same project (sketch-pad-simple.js); ?simple in the address does it too
    scratch  open this tab's scratch (its loop and layers as tracks, edits saved back), as ?r= does:
             a lesson builds on what you played a step before
  Reflects: counting (the count-in), recording, playing, fresh (opened from a link, not played yet),
           view="fall" (the notes falling onto the keys instead of the roll; the switch is in its tools)

  Events: clip:change { clip, text } on every change.
  Listens on document: noteon / noteoff (not demo notes) while recording.
  Plays through the page's <piano-audio> when there is one, else on its own.

  Keys, with focus in the pad: Ctrl/⌘+Z undoes. On a note in the roll, see
  <piano-roll edit>. Letter keys stay the piano's.
*/
import { encode, decode, tidy, timed, MAX_BARS } from "../music/clip.js";
import { icon } from "./icons.js";
import { transport } from "../audio/transport.js";
import { ui } from "../i18n/index.js";
import "./piano-roll.js";
import { GM_FAMILIES, GM_PROGRAMS } from "../piano/synths/gm-names.js";
import { studio } from "../studio.js";
import { mixin } from "../mixin.js";
import { STYLE } from "./sketch-pad-style.js";
import { tracks } from "./sketch-pad-tracks.js";
import { sources, DRAFT } from "./sketch-pad-sources.js";
import { playing } from "./sketch-pad-play.js";
import { simple, SIMPLE_STYLE } from "./sketch-pad-simple.js";

const STAYS = ["sketch_not_saved", "sketch_hint", "sketch_opened", "sketch_opened_own", "sketch_opened_more", "sketch_count", "sketch_recording"]; // the rest is news, and goes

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
		this.active = 0;
	}
	/* every clip, in the link's order: the one edited (this.clip) at its place among the others */
	all() {
		const o = this.rest.others;
		return [...o.slice(0, this.active), this.clip, ...o.slice(this.active)];
	}
	/* the whole link: every clip (a track each), as they came */
	get text() {
		const { extra, bars } = this.rest;
		const list = this.all();
		return encode(list, { extra, bars: list.length > 1 ? bars : undefined });
	}
	/* a new sketch's tempo: the attribute, else the bar's */
	get bpm() {
		return Number(this.getAttribute("bpm")) || transport.bpm;
	}
	/* one tempo, the bar's: a sketch sets it when it loads (and on undo); changing it in the bar changes the sketch */
	pushTempo() {
		if (transport.bpm === this.clip.bpm || this.clockIsOthers) return;
		this._pushing = true;
		transport.setBpm(this.clip.bpm);
		this._pushing = false;
	}
	onTempo({ bpm, running, owner }) {
		if ((this.playing || this.recording || this.counting) && running && owner !== "sketch") return this.stopAll();
		if (this._pushing || bpm === this.clip.bpm || this.recording || this.counting || this.clockIsOthers) return;
		this.set({ ...this.clip, bpm });
	}
	connectedCallback() {
		if (!document.getElementById("sketch-pad-style")) {
			const s = document.createElement("style");
			s.id = "sketch-pad-style";
			s.textContent = STYLE + SIMPLE_STYLE;
			document.head.append(s);
		}
		if (!this.$roll) (this.build(), this.buildSimple());
		// ?simple: the simple editor (your tune, one drum row, Play, Undo, Save); More is the whole pad
		if (this.hasAttribute("link") && new URLSearchParams(location.search).has("simple")) this.toggleAttribute("simple", true);
		this._onNote = (e) => this.onNote(e);
		this._onHash = () => this.fromAddress();
		document.addEventListener("noteon", this._onNote, true);
		document.addEventListener("noteoff", this._onNote, true);
		window.addEventListener("hashchange", this._onHash);
		this._onAdd = (e) => this.addNotes(e.detail || {});
		document.addEventListener("clip:add", this._onAdd);
		this._onDockSound = (e) => this.onDockSound(e);
		document.addEventListener("sound:change", this._onDockSound);
		// home's loop carried in, stopped from the header (or by anything): Play is Play again
		this._onState = () => queueMicrotask(() => this.showCarried());
		document.addEventListener("player:state", this._onState);
		// "Saved" only when the file is: the store says so after the write committed
		this._onSave = (e) => this.onSave(e.detail || {});
		document.addEventListener("save:state", this._onSave);
		this.load();
		this._unTempo = transport.subscribe((s) => this.onTempo(s));
	}
	disconnectedCallback() {
		this.stopAll();
		document.removeEventListener("noteon", this._onNote, true);
		document.removeEventListener("noteoff", this._onNote, true);
		window.removeEventListener("hashchange", this._onHash);
		document.removeEventListener("clip:add", this._onAdd);
		document.removeEventListener("sound:change", this._onDockSound);
		document.removeEventListener("player:state", this._onState);
		document.removeEventListener("save:state", this._onSave);
		// the dock goes back to the person's own piano
		if (this.hasAttribute("link")) document.querySelector("piano-audio")?.unlend?.();
		this._unTempo?.();
		clearTimeout(this._sayTimer);
	}
	attributeChangedCallback(name, before, after) {
		if (this.isConnected && this.$roll && before !== after) this.load();
	}
	build() {
		this.innerHTML = `
			<sketch-bar>
				<button type="button" name="play" aria-pressed="false"></button>
				<button type="button" name="record" aria-pressed="false"></button>
				<button type="button" name="share" aria-label="${ui("sketch_share")}" title="${ui("sketch_share")}" popovertarget="sketch-share" aria-expanded="false">${icon("share")}</button>
				<button type="button" name="track" popovertarget="sketch-tracks" aria-expanded="false" translate="no"></button>
				<span name="note" hidden>
					<button type="button" name="shorter" aria-label="${ui("sketch_shorter")}" title="${ui("sketch_shorter")}">${icon("shorter")}</button>
					<button type="button" name="longer" aria-label="${ui("sketch_longer")}" title="${ui("sketch_longer")}">${icon("longer")}</button>
					<button type="button" name="delete" aria-label="${ui("sketch_delete")}" title="${ui("sketch_delete")}">${icon("trash")}</button>
				</span>
				<span name="end">
					<button type="button" name="undo" shortcut="undo" aria-label="${ui("sketch_undo")}" title="${ui("sketch_undo")}">${icon("undo")}</button>
					<label title="${ui("sketch_view")}">${icon("roll")}<select name="view" aria-label="${ui("sketch_view")}"><option value="roll">${ui("sketch_view_roll")}</option><option value="fall">${ui("sketch_view_fall")}</option><option value="list">${ui("sketch_view_list")}</option></select></label>
				</span>
			</sketch-bar>
				<section id="sketch-tracks" name="tracks" popover>
					<fieldset><legend>${ui("sketch_tracks")}</legend><span name="list"></span></fieldset>
					<button type="button" name="add-track">${icon("plus")} ${ui("sketch_add_track")}</button>
					<label name="sound"><span></span><select name="sound">${GM_FAMILIES.map((f, fi) => `<optgroup label="${f.name}">${GM_PROGRAMS.filter((p) => p.family === f.id).map((p) => `<option value="${p.program}">${p.name}</option>`).join("")}</optgroup>`).join("")}<option value="drums">${ui("tf_drums")}</option></select></label>
				</section>
				<section id="sketch-share" name="share-menu" popover><button type="button" name="share-link">${icon("link")} ${ui("sketch_share_link")}</button><button type="button" name="save-midi">${icon("download")} ${ui("save_midi")}</button><button type="button" name="save-audio">${icon("download")} ${ui("save_audio")}</button><small name="why" hidden>${ui("sketch_save_none")}</small></section>
			<sketch-stage>
				<output role="status" aria-live="polite"></output>
				<button type="button" name="retry" hidden>${ui("sketch_try_again")}</button>
				<piano-roll edit rows="pitch"></piano-roll>
				<note-fall direction="down" hidden></note-fall>
				<sketch-list hidden><ol></ol><button type="button" name="add">${ui("sketch_add")}</button></sketch-list>
				<sketch-count hidden aria-hidden="true"></sketch-count>
			</sketch-stage>`;
		const $ = (s) => this.querySelector(s);
		this.$record = $('[name="record"]');
		this.$play = $('[name="play"]');
		this.$share = $('[name="share"]');
		this.$track = $('button[name="track"]');
		this.$tracks = $('section[name="tracks"]');
		this.$sound = $('select[name="sound"]');
		this.$soundLabel = $('label[name="sound"] > span');
		this.$tracks.addEventListener("beforetoggle", (e) => {
			this.$track.setAttribute("aria-expanded", String(e.newState === "open"));
			if (e.newState !== "open") return;
			const r = this.$track.getBoundingClientRect();
			this.$tracks.style.setProperty("--menu-top", `${Math.round(r.bottom + 6)}px`);
			this.$tracks.style.setProperty("--menu-left", `${Math.max(4, Math.min(Math.round(r.left), innerWidth - 300))}px`);
			this.showTracks();
		});
		this.$tracks.addEventListener("click", (e) => {
			const b = e.target.closest("button");
			if (!b) return;
			if (b.name === "add-track") return this.addTrack();
			if (b.name === "mute") return this.muteTrack(Number(b.value));
			if (b.name === "remove") return this.removeTrack(Number(b.value));
		});
		this.$tracks.addEventListener("change", (e) => {
			if (e.target.name === "sketch-track") return this.pick(Number(e.target.value));
			if (e.target === this.$sound) {
				const v = this.$sound.value;
				this.set(v === "drums" ? { ...this.clip, drums: true } : { ...this.clip, drums: false, program: Number(v) });
				this.showTracks();
			}
		});
		this.$noteTools = $('span[name="note"]');
		this.$status = $("sketch-stage > output");
		this.$retry = $('sketch-stage > [name="retry"]');
		this.$retry.addEventListener("click", () => (this.$retry.hidden = true) && this.saveBack(true));
		this.press(this.$play, false, "play", "sketch_play");
		this.press(this.$record, false, "record", "sketch_record");
		this.$roll = $("piano-roll");
		this.$fall = $("note-fall");
		this.$view = $('[name="view"]');
		this.$view.addEventListener("change", () => this.setView(this.$view.value));
		this.$count = $("sketch-count");
		this.$listBox = $("sketch-list");
		this.$list = $("ol");
		this.$record.addEventListener("click", () => (this.recording || this.counting ? this.stopRecording() : this.record()));
		this.$play.addEventListener("click", () => this.togglePlay());
		// share opens two ways out: the link, or a MIDI file of every clip
		const menu = $('[name="share-menu"]');
		menu.addEventListener("beforetoggle", (e) => {
			this.$share.setAttribute("aria-expanded", String(e.newState === "open"));
			if (e.newState !== "open") return;
			const r = this.$share.getBoundingClientRect();
			menu.style.setProperty("--menu-top", `${Math.round(r.bottom + 6)}px`);
			menu.style.setProperty("--menu-left", `${Math.max(4, Math.round(r.left))}px`);
		});
		menu.addEventListener("click", (e) => {
			const b = e.target.closest("button");
			if (!b) return;
			if (b.disabled) return;
			menu.hidePopover();
			b.name === "save-midi" ? this.saveMidi() : b.name === "save-audio" ? this.saveAudio() : this.share();
		});
		$('[name="undo"]').addEventListener("click", () => this.undo());
		$('[name="shorter"]').addEventListener("click", () => this.editSelected({ len: -1 }));
		$('[name="longer"]').addEventListener("click", () => this.editSelected({ len: 1 }));
		$('[name="delete"]').addEventListener("click", () => this.editSelected(null));
		$('[name="add"]').addEventListener("click", () => this.addNote());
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

	/* the store's word on this project's file: nothing while saving, Saved once committed, Not saved with a way to try again */
	onSave({ id, state }) {
		if (!this.project || id !== this.project.id || !this.$retry) return;
		this.$retry.hidden = state !== "failed";
		if (state === "saving" && ["sketch_saved", "sketch_not_saved"].includes(this._key)) {
			clearTimeout(this._sayTimer);
			this._key = null;
			this.showState();
		} else if (state === "saved") this.say("sketch_saved");
		else if (state === "failed") this.say("sketch_not_saved");
	}

	/* one short line over the music: what to do now stays, news (copied, undone) goes after a while */
	say(key, vars) {
		const c = this.clip;
		clearTimeout(this._sayTimer);
		this._key = key;
		this.$status.value = ui(key, { n: c.notes.length, bars: c.bars, max: MAX_BARS, ...vars });
		if (!STAYS.includes(key)) {
			this._sayTimer = setTimeout(() => {
				this._key = null;
				this.showState();
			}, 5000);
		}
	}
	/* anything in any track: what Save and Share would write */
	hasNotes() {
		return this.all().some((x) => x.notes.length);
	}
	/* the state, always there when no news is: count-in, recording, or how many notes (none yet) */
	showState() {
		if (!this.$status || (this._key && !["sketch_count", "sketch_recording", "sketch_hint"].includes(this._key))) return;
		const n = this.clip.notes.length;
		const key = this.counting ? "sketch_count" : this.recording ? "sketch_recording" : n ? (n === 1 ? "sketch_notes_1" : "sketch_notes") : "sketch_notes_none";
		this._key = this.counting || this.recording ? key : null;
		this.$status.value = ui(key, { n });
	}

	/* a change: remember the last one for undo, show it, keep it */
	set(clip, note) {
		const before = { text: this.text, active: this.active, ids: this.project?.ids.slice() };
		const next = tidy(clip);
		if (encode(next) === encode(this.clip)) return this.show();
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
		// a track with notes in it (a kit's too): what a lesson's "add a track" waits for
		if (next.notes.length) studio("track", { drums: next.drums, notes: next.notes.length, tracks: this.all().length });
	}
	save() {
		const text = this.text;
		if (this.builtin) this.fork().then(() => this.saveBack());
		else if (this.project) this.saveBack();
		else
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
		// a step back across every track: the whole link as it was, and which one was being edited
		const u = this.undos.pop();
		if (this.project && u.ids) this.project.ids = u.ids;
		const clips = decode(u.text);
		this.adopt(Object.assign(clips, { extra: this.rest.extra, bars: this.rest.bars }), u.active);
		this.showTracks();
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
		this.$roll.hidden = view !== "roll";
		this.$listBox.hidden = view !== "list";
		this.setAttribute("view", view);
		this.$view.previousElementSibling.outerHTML = icon(view);
		if (fall) this.selected = -1;
		this.show();
	}
	/* the falling view: the clip coming down (looped far enough ahead), or, while recording, what you play rising */
	showFall(ms) {
		if (this.$fall.hidden) return;
		const f = this.$fall;
		if (this.recording || this.counting) {
			if (f.getAttribute("direction") !== "up") f.setAttribute("direction", "up");
			f.notes = this.playedSince(ms).map((n) => (n.held ? { midi: n.midi, on: n.on, vel: n.vel } : { midi: n.midi, on: n.on, off: n.off, vel: n.vel }));
			f.time = ms;
			return;
		}
		if (f.getAttribute("direction") !== "down") f.setAttribute("direction", "down");
		const c = this.clip;
		const loop = (60000 / c.bpm) * c.beats * c.bars; // one pass, ms (swing moves only the off-beats)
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
		this.$roll.setAttribute("rows", c.drums ? "drums" : "pitch");
		this.$roll.setAttribute("notes", JSON.stringify(c.notes));
		// the clips that play along (layers in a link): seen as well as heard, hollow
		// only ghosts of the same kind: a kit's pads aren't pitches, nor pitches pads (they still play)
		const ghosts = (this.rest?.others || []).filter((x) => !!x.drums === !!c.drums).flatMap((x) => x.notes.map(({ step, len, midi }) => ({ step: step % (c.steps * c.bars), len, midi })));
		ghosts.length ? this.$roll.setAttribute("ghosts", JSON.stringify(ghosts)) : this.$roll.removeAttribute("ghosts");
		this.pushTempo();
		this.toggleAttribute("empty", !c.notes.length);
		this.showTracks();
		this.showTools();
		this.showList();
		this.showState();
		this.showSimple();
		if (!this.playing) this.showFall(this.recording || this.counting ? 0 : null);
		if (centre) requestAnimationFrame(() => this.$roll.centre());
	}
	showTools() {
		const busy = this.recording || this.counting;
		const none = this.selected < 0 || busy;
		this.querySelector('[name="undo"]').disabled = busy || !this.undos.length;
		// a selected note's tools take the place of Record and Share; focus goes along if it was there
		const swap = [this.$record, this.$share, this.$track];
		const had = swap.includes(document.activeElement) || this.$noteTools.contains(document.activeElement);
		this.$noteTools.hidden = none;
		swap.forEach((b) => (b.hidden = !none));
		if (had) (none ? this.$record : this.$noteTools.querySelector("button")).focus();
		this.$play.disabled = busy || !this.clip.notes.length;
		// Share stays open to tap: with nothing in any track its entries are off, and say why
		this.$share.disabled = busy;
		const nothing = !this.hasNotes();
		for (const b of this.querySelectorAll('section[name="share-menu"] button')) b.disabled = nothing;
		this.querySelector('section[name="share-menu"] small').hidden = !nothing;
	}
	showList() {
		const notes = this.clip.notes;
		this.$list.setAttribute("aria-label", ui("sketch_list", { n: notes.length }));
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
		(li?.querySelector(`[name="${name}"]`) || li?.querySelector("button") || this.$view).focus();
	}

}

mixin(SketchPad, tracks, sources, playing, simple);
