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
import { encode, decode, tidy, quantise, beatOf, timed, MAX_BARS, MAX_LINK, VEL } from "../music/clip.js";
import { engine } from "../band/sounds.js";
import { icon } from "./icons.js";
import { transport } from "../audio/transport.js";
import { ui } from "../i18n/index.js";
import "./piano-roll.js";
import { GM_FAMILIES, GM_PROGRAMS } from "../piano/synths/gm-names.js";
import { currentId as currentScratchId, get as getRecording, loopOf, layersOf, updateDoc, isOwn, phraseOf, tempoAt, clickAt, createRecording } from "../store/recordings.js";
import { songProject, jamProject } from "../music/projects.js";
import { loopClip } from "../music/loop.js";
import { when } from "./recording-list.js";
import { saveMidi, saveAudio, fromGrid } from "./save-midi.js";
import { PPQ } from "../music/midi-file.js";
import { studio } from "../studio.js";

const DRAFT = "ostinato:sketch";
const STAYS = ["sketch_hint", "sketch_opened", "sketch_opened_own", "sketch_opened_more", "sketch_count", "sketch_recording"]; // the rest is news, and goes
const COUNT_KEYS = [76, 77]; // GM hi and low wood block: the count-in and the click

const STYLE = `
sketch-pad { display: flex; flex-direction: column; gap: 0.4rem; min-height: 0; min-width: 0; }
/* one row above the music, never wider than it needs: play, record, share (or a selected note's
   tools in their place), and on its right undo and the view */
sketch-pad sketch-bar { display: flex; align-items: center; gap: 0.25rem; max-width: 26rem; min-width: 0; }
sketch-pad sketch-bar > span { display: flex; gap: 0.25rem; align-items: center; }
sketch-pad sketch-bar > span[name="end"] { margin-left: auto; }
sketch-pad sketch-bar [hidden] { display: none !important; }
sketch-pad sketch-bar button, sketch-pad sketch-bar label { flex: none; box-sizing: border-box; width: max(44px, 2.6rem); height: max(44px, 2.6rem); padding: 0; display: inline-grid; place-items: center; border: 1px solid var(--color-border, #0003); border-radius: var(--radius, 0.5rem); background: var(--color-bg, #f4f4f4); color: inherit; }
sketch-pad sketch-bar button:disabled { opacity: 0.35; }
sketch-pad sketch-bar button[name="record"] svg { color: #d22; }
/* the button that matters now: Record on an empty pad and while it records, else Play */
sketch-pad[empty] sketch-bar button[name="record"], sketch-pad:not([empty], [recording], [counting]) sketch-bar button[name="play"], sketch-pad:is([recording], [counting]) sketch-bar button[name="record"] { background: var(--color-accent, teal); color: var(--color-on-accent, white); border-color: transparent; }
sketch-pad:is([recording], [counting]) sketch-bar button[name="record"] svg { color: inherit; }
/* the view: a native select, unseen, over its icon */
sketch-pad sketch-bar label { position: relative; }
sketch-pad sketch-bar label select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; font: inherit; cursor: pointer; }
sketch-pad sketch-bar label:has(select:focus-visible) { outline: 2px solid var(--color-accent, teal); outline-offset: 1px; }
/* a small phone: six buttons of 44px fit, reaching a little into the band's margin */
@media (max-width: 22rem) { sketch-pad sketch-bar { margin-inline: -0.4rem; } sketch-pad sketch-bar, sketch-pad sketch-bar > span { gap: 2px; } sketch-pad sketch-bar button, sketch-pad sketch-bar label { width: 44px; height: 44px; } }
/* what to do now: one short line over the foot of the music, there only when it says something;
   held at its left edge, so a longer line grows to the right and moves nothing */
sketch-pad sketch-stage > output { position: absolute; z-index: 5; left: 0.5rem; bottom: 0.5rem; box-sizing: border-box; max-width: calc(100% - 1rem); height: calc(1.3em + 0.6rem); padding: 0.3rem 0.7rem; border-radius: 1rem; background: var(--color-surface, white); box-shadow: 0 0.1rem 0.5rem #0002; font-size: 0.85rem; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--color-text-info, gray); pointer-events: none; transition: opacity 0.2s; }
sketch-pad sketch-stage > output:empty { opacity: 0; }
sketch-pad sketch-stage { position: relative; flex: 1 1 0; min-height: 3.5rem; display: flex; flex-direction: column; }
sketch-pad sketch-stage piano-roll { flex: 1 1 0; min-height: 0; }
/* the other view of the same clip: it takes the roll's box, so switching moves nothing */
sketch-pad sketch-stage note-fall { flex: 1 1 0; min-height: 0; }
/* as the page's tool, its columns run edge to edge like the keys under them */
sketch-pad[data-slot="tool"] sketch-stage note-fall { margin-inline: calc(-1 * var(--band-pad-x, 0px)); }
sketch-pad sketch-stage [hidden] { display: none; }
sketch-pad sketch-count { position: absolute; inset: 0; z-index: 4; display: grid; place-items: center; pointer-events: none; font-size: clamp(4rem, 20vmin, 9rem); font-weight: 800; font-variant-numeric: tabular-nums; color: var(--color-accent, teal); text-shadow: 0 0 0.5rem var(--color-bg, white); }
sketch-pad sketch-count[hidden] { display: none; }
sketch-pad sketch-count[beat] { animation: sketch-beat 0.25s ease-out; }
@keyframes sketch-beat { from { transform: scale(1.25); opacity: 0.6; } }
@media (prefers-reduced-motion: reduce) { sketch-pad sketch-count[beat] { animation: none; } }
sketch-pad sketch-list { position: absolute; inset: 0; overflow: auto; overscroll-behavior: contain; }
sketch-pad sketch-list[hidden] { display: none; }
sketch-pad sketch-list ol { margin: 0; padding: 0; list-style: none; }
sketch-pad sketch-list li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem; margin: 0 0 0.4rem; }
sketch-pad sketch-list li span { flex: 1 1 12rem; }
sketch-pad sketch-list li button, sketch-pad sketch-list > button { min-width: 2.75rem; min-height: 2.75rem; border: 1px solid var(--color-border, #0002); border-radius: var(--radius, 0.5rem); background: none; color: inherit; }
sketch-pad sketch-list li[selected] span { font-weight: 600; }
sketch-pad section[name="share-menu"] { position: fixed; inset: var(--menu-top, 6rem) auto auto var(--menu-left, 0.4rem); margin: 0; padding: 0.4rem; border: 1px solid var(--color-border, #0003); border-radius: var(--radius, 0.5rem); background: var(--color-surface, white); color: inherit; box-shadow: 0 0.4rem 1.5rem rgb(0 0 0 / 0.25); }
sketch-pad section[name="share-menu"]:popover-open { display: grid; gap: 0.25rem; }
sketch-pad section[name="share-menu"] button { display: inline-flex; align-items: center; gap: 0.5rem; min-height: 2.75rem; padding: 0 0.8rem; border: 0; border-radius: var(--radius, 0.5rem); background: var(--color-bg-2, #eee); color: inherit; font: inherit; font-weight: 600; text-align: left; }
sketch-pad sketch-bar button[name="track"] { font: inherit; font-size: 0.72rem; letter-spacing: -0.04em; font-weight: 700; line-height: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 1px; }
sketch-pad section[name="tracks"] { position: fixed; inset: var(--menu-top, 6rem) auto auto var(--menu-left, 0.4rem); width: min(18rem, calc(100vw - 0.8rem)); box-sizing: border-box; margin: 0; padding: 0.6rem; border: 1px solid var(--color-border, #0003); border-radius: var(--radius, 0.5rem); background: var(--color-surface, white); color: inherit; box-shadow: 0 0.4rem 1.5rem rgb(0 0 0 / 0.25); }
sketch-pad section[name="tracks"]:popover-open { display: grid; gap: 0.5rem; }
sketch-pad section[name="tracks"] fieldset { margin: 0; padding: 0; border: 0; display: grid; gap: 0.25rem; }
sketch-pad section[name="tracks"] legend { padding-bottom: 0.3rem; font-size: 0.85rem; color: var(--color-text-info, gray); }
sketch-pad section[name="tracks"] [name="list"] { display: grid; gap: 0.25rem; }
sketch-pad section[name="tracks"] [name="list"] [name="row"] { display: flex; align-items: center; gap: 0.25rem; }
sketch-pad section[name="tracks"] [name="list"] [name="row"] > label { flex: 1 1 auto; min-width: 0; }
sketch-pad section[name="tracks"] button { display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; min-width: 44px; min-height: 44px; padding: 0 0.6rem; border: 0; border-radius: var(--radius, 0.5rem); background: var(--color-bg-2, #eee); color: inherit; font: inherit; font-weight: 600; }
sketch-pad section[name="tracks"] button[name="mute"][aria-pressed="true"] { background: var(--color-text, #222); color: var(--color-bg, #fff); }
sketch-pad section[name="tracks"] [name="list"] label { display: flex; align-items: center; gap: 0.5rem; min-height: 44px; padding: 0 0.6rem; border-radius: var(--radius, 0.5rem); cursor: pointer; }
sketch-pad section[name="tracks"] [name="list"] label:has(input:checked) { background: var(--color-text, #222); color: var(--color-bg, #fff); }
sketch-pad section[name="tracks"] [name="list"] label:has(input:focus-visible) { outline: 2px solid var(--color-accent, teal); outline-offset: 2px; }
sketch-pad section[name="tracks"] [name="list"] input { position: absolute; opacity: 0; pointer-events: none; }
sketch-pad section[name="tracks"] [name="list"] small { font-weight: 400; opacity: 0.8; }
sketch-pad section[name="tracks"] label[name="sound"] { display: grid; gap: 0.25rem; font-size: 0.85rem; color: var(--color-text-info, gray); }
sketch-pad section[name="tracks"] select { min-height: 44px; font: inherit; color: var(--color-text, inherit); }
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
	/* a link came in: this pad edits its first clip and keeps the rest, playing along */
	adopt(clips, active = 0) {
		this.active = Math.min(active, clips.length - 1);
		this.clip = clips[this.active];
		this.rest = { others: clips.filter((_, i) => i !== this.active), extra: clips.extra || [], bars: clips.bars };
	}
	/* the track to edit: it takes the roll; the one before goes on playing, hollow */
	pick(i) {
		const list = this.all();
		if (i === this.active || !list[i]) return;
		this.adopt(Object.assign(list, { extra: this.rest.extra, bars: this.rest.bars }), i);
		this.selected = -1;
		this.show(true);
		this.showTracks();
		this.say("sketch_track_now", { name: this.trackName(i) });
	}
	/* a change to the tracks (add, remove, mute) as one step back for undo */
	snapshot() {
		this.undos.push({ text: this.text, active: this.active, ids: this.project?.ids.slice() });
		if (this.undos.length > 100) this.undos.shift();
	}
	retrack(list, active, say) {
		this.adopt(Object.assign(list, { extra: this.rest.extra, bars: this.rest.bars }), active);
		this.selected = -1;
		this.save();
		this.show(true);
		this.showTracks();
		if (say) this.say(...say);
		if (this.playing) this.play();
	}
	/* + Track: an empty one on the same grid, to record or draw into; it becomes the one edited */
	addTrack() {
		if (this.recording || this.counting) return;
		this.snapshot();
		const c = this.clip;
		const list = [...this.all(), tidy({ bpm: c.bpm, beats: c.beats, steps: c.steps, swing: c.swing, bars: c.bars, program: 0 })];
		this.project?.ids.push(null);
		this.retrack(list, list.length - 1, ["sketch_track_added", { name: this.trackName(list.length - 1) }]);
	}
	removeTrack(i) {
		const list = this.all();
		if (list.length < 2 || this.recording || this.counting) return;
		this.snapshot();
		const name = this.trackName(i);
		list.splice(i, 1);
		this.project?.ids.splice(i, 1);
		this.retrack(list, Math.min(this.active > i ? this.active - 1 : this.active, list.length - 1), ["sketch_track_removed", { name }]);
	}
	/* muted: kept and shown, not heard (the link's m on its clip) */
	muteTrack(i) {
		const list = this.all();
		if (!list[i]) return;
		this.snapshot();
		list[i] = tidy({ ...list[i], muted: !list[i].muted });
		this.retrack(list, this.active);
	}
	trackName(i) {
		if (this.names?.[i]) return this.names[i];
		return i ? ui("sketch_layer", { n: i }) : ui("sketch_track");
	}
	/* "Acoustic Grand Piano", "Drums"; short: the family, "Piano", "Bass" (what you'll hear, on the Track button) */
	soundName(c, short = false) {
		if (c.drums) return ui(short ? "tf_drums_short" : "tf_drums");
		const p = GM_PROGRAMS[c.program ?? 0];
		return short ? ui("tf_" + p.family) : p.name;
	}
	showTracks() {
		if (!this.$track) return;
		const c = this.clip;
		const label = ui("sketch_track_label", { name: this.trackName(this.active), sound: this.soundName(c) });
		this.$track.setAttribute("aria-label", label);
		this.$track.title = label;
		// a kit shows a drum, the same size as the words on the button
		if (c.drums) this.$track.innerHTML = icon("drum");
		else this.$track.textContent = this.soundName(c, true);
		const esc = (s) => String(s).replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]);
		const list = this.all();
		this.$tracks.querySelector('[name="list"]').innerHTML = list
			.map((x, i) => {
				const name = esc(this.trackName(i));
				const mute = esc(ui(x.muted ? "sketch_unmute" : "sketch_mute", { name: this.trackName(i) }));
				const drop = esc(ui("sketch_remove_track", { name: this.trackName(i) }));
				return `<div name="row"><label><input type="radio" name="sketch-track" value="${i}" ${i === this.active ? "checked" : ""}><span><b>${name}</b> <small>${esc(this.soundName(x))}</small></span></label><button type="button" name="mute" value="${i}" aria-pressed="${!!x.muted}" aria-label="${mute}" title="${mute}">${icon(x.muted ? "mute" : "volume")}</button>${list.length > 1 ? `<button type="button" name="remove" value="${i}" aria-label="${drop}" title="${drop}">${icon("close")}</button>` : ""}</div>`;
			})
			.join("");
		this.$sound.value = c.drums ? "drums" : String(c.program ?? 0);
		this.$soundLabel.textContent = ui("sketch_track_sound", { name: this.trackName(this.active) });
	}
	/* a new sketch's tempo: the attribute, else the bar's */
	get bpm() {
		return Number(this.getAttribute("bpm")) || transport.bpm;
	}
	/* one tempo, the bar's: a sketch sets it when it loads (and on undo); changing it in the bar changes the sketch */
	pushTempo() {
		if (transport.bpm === this.clip.bpm) return;
		this._pushing = true;
		transport.setBpm(this.clip.bpm);
		this._pushing = false;
	}
	onTempo({ bpm, running, owner }) {
		if ((this.playing || this.recording || this.counting) && running && owner !== "sketch") return this.stopAll();
		if (this._pushing || bpm === this.clip.bpm || this.recording || this.counting) return;
		this.set({ ...this.clip, bpm });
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
		this._unTempo = transport.subscribe((s) => this.onTempo(s));
	}
	disconnectedCallback() {
		this.stopAll();
		document.removeEventListener("noteon", this._onNote, true);
		document.removeEventListener("noteoff", this._onNote, true);
		window.removeEventListener("hashchange", this._onHash);
		document.removeEventListener("clip:add", this._onAdd);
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
				<section id="sketch-share" name="share-menu" popover><button type="button" name="share-link">${icon("link")} ${ui("sketch_share_link")}</button><button type="button" name="save-midi">${icon("download")} ${ui("save_midi")}</button><button type="button" name="save-audio">${icon("download")} ${ui("save_audio")}</button></section>
			<sketch-stage>
				<output role="status" aria-live="polite"></output>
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
		this.$play.addEventListener("click", () => (this.playing ? this.stopPlaying() : this.play()));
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

	/* where the clip comes from: the address, the attribute, your last sketch, or nothing yet */
	load() {
		// ?r=<id>: a scratch from Projects and scratches (or home's pencil): its loop and layers, as tracks, saved back into it
		const q = new URLSearchParams(location.search);
		// scratch: this tab's own scratch (a lesson builds on what you played a step before)
		const r = (this.hasAttribute("link") && q.get("r")) || (this.hasAttribute("scratch") && currentScratchId());
		if (r) return void this.fromRecording(r);
		if (this.hasAttribute("scratch")) {
			this.clip = tidy({ bpm: this.bpm, bars: 2 });
			this.show(true);
			return this.say("sketch_no_scratch");
		}
		// ?song=<riff>&bars=1+3 or ?jam=Am.F.C.G&feel=rock: the band's music as tracks, built in until you change it
		if (this.hasAttribute("link") && (q.get("song") || q.get("jam"))) return void this.fromBuiltIn(q);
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
	/*
	  A recording as a project: its newest loop and that loop's layers, each a track (its edited version when it
	  has one, else its grid as played). With no loop yet, the last phrase you played, cut as home's ↻ would.
	  Edits go back into the same clips (store/recordings.js updateDoc): edited beside as played, never over it.
	*/
	async fromRecording(id) {
		const doc = await getRecording(id);
		if (!doc) {
			this.clip = tidy({ bpm: this.bpm, bars: 2 });
			this.show(true);
			return this.say("recording_gone");
		}
		let loop = loopOf(doc);
		let cut = null;
		if (!loop) {
			// no loop yet: the last phrase of your own notes, as home's ↻ would cut it (kept once you edit)
			const own = doc.tracks[0].notes.filter(isOwn).map((n) => ({ ...n, off: n.off ?? n.on + 200 }));
			if (!own.length) {
				this.clip = tidy({ bpm: this.bpm, bars: 2 });
				this.show(true);
				return this.say("sketch_hint");
			}
			const phrase = phraseOf(own, Infinity);
			const { bpm, beats } = tempoAt(doc, phrase[0].on, transport);
			loop = cut = { id: Date.now().toString(36), kind: "loop", ...loopClip(own, { from: phrase[0].on, to: phrase.at(-1).on, click: clickAt(doc, phrase[0].on), bpm, beats }) };
		}
		const layers = layersOf(doc, loop.id);
		const asClip = (c, program = 0) => {
			const e = c.edited;
			const g = e?.grid || c.grid;
			return tidy({ bpm: g.bpm, beats: g.beats, steps: g.steps, bars: g.bars, swing: 0.5, notes: g.notes, program: e?.program ?? program, drums: !!e?.drums, muted: !!e?.muted });
		};
		const clips = [asClip(loop, loop.program ?? 0), ...layers.map((t) => asClip(t.clips[0], t.prog?.[0]?.[1] ?? 0))];
		this.project = { id, loop, cut, ids: [loop.id, ...layers.map((t) => t.id)] };
		// a song or jam made yours keeps its parts' names and its chords
		const own = doc.source === "song" || doc.source === "jam";
		this.names = own ? [doc.tracks[0].name, ...layers.map((t) => t.name)] : null;
		doc.changes ? this.$roll.setAttribute("chords", JSON.stringify(doc.changes)) : this.$roll.removeAttribute("chords");
		this.undos = [];
		this.adopt(Object.assign(clips, { extra: [], bars: clips[0].bars }));
		this.selected = -1;
		this.show(true);
		this.showTracks();
		// "10:46 AM · 1 bar · + Layer 1": which scratch, how long, what plays along
		const bars = clips[0].bars === 1 ? ui("sketch_bars_1") : ui("sketch_bars", { n: clips[0].bars });
		const head = `${doc.title || when(doc.startedAt, true)} · ${bars}`;
		this.say(clips.length > 1 ? "sketch_opened_more" : "sketch_opened_own", { bars: head, others: clips.slice(1).map((_, i) => ui("sketch_layer", { n: i + 1 })).join(", ") });
	}
	fromBuiltIn(q) {
		const num = (k) => Number(q.get(k)) || undefined;
		const p = q.get("song")
			? songProject(q.get("song"), { bars: q.get("bars"), bpm: num("bpm"), feel: q.get("feel") })
			: jamProject({ chords: q.get("jam").split(/[.\s]+/).filter(Boolean), feel: q.get("feel") || "rock", bpm: num("bpm") || 70, voiceLead: q.has("vl") });
		if (!p) {
			this.clip = tidy({ bpm: this.bpm, bars: 2 });
			this.show(true);
			return this.say("sketch_bad_link");
		}
		// a lesson's "you play": that track muted, so you play it over the rest
		const mute = (q.get("mute") || "").split(/[\s,+]+/).map((m) => (m === "piano" ? p.names[0] : m));
		const clips = p.clips.map((c, i) => tidy({ ...c, muted: mute.includes(p.names[i]) }));
		this.builtin = p;
		this.names = p.names.map((n) => ui("band_part_" + n));
		this.undos = [];
		this.adopt(Object.assign(clips, { extra: [], bars: clips[0].bars }), 0);
		this.$roll.setAttribute("chords", JSON.stringify(p.changes));
		this.selected = -1;
		this.show(true);
		this.showTracks();
		this.say("sketch_opened_more", { bars: p.title, others: this.names.slice(1).join(", ") });
	}
	/* the first change to a built-in song or jam makes it yours: a project in the list, "Gypsy Woman, 11:40 AM" */
	async fork() {
		const p = this.builtin;
		this.builtin = null;
		const list = this.all();
		const at = new Date().toISOString();
		const edited = (c) => ({ at, grid: { bpm: c.bpm, beats: c.beats, steps: c.steps, bars: c.bars, notes: c.notes }, program: c.program, drums: c.drums, muted: !!c.muted });
		const loopId = Date.now().toString(36);
		const c0 = list[0];
		const loop = { id: loopId, kind: "loop", from: null, to: null, play: "grid", free: { len: 0, notes: [] }, grid: edited(c0).grid, edited: edited(c0), use: "edited" };
		const layers = list.slice(1).map((c, i) => {
			const id = "layer-" + loopId + i;
			return { id, name: this.trackName(i + 1), ch: 0, role: "layer", prog: [[0, c.program]], ctl: [], notes: [], clips: [{ id, kind: "layer", of: loopId, from: null, len: null, play: "grid", free: { len: 0, notes: [] }, grid: edited(c).grid, edited: edited(c), use: "edited" }] };
		});
		const id = await createRecording({
			source: p.kind,
			title: `${p.title}, ${when(at, true)}`,
			chords: p.chords,
			changes: p.changes,
			tracks: [{ name: this.trackName(0), ch: 0, role: null, prog: [[0, c0.program]], ctl: [], notes: [], clips: [loop] }, ...layers],
		});
		this.project = { id, loop, cut: null, ids: [loopId, ...layers.map((l) => l.id)] };
		// the address is this project's now: a reload opens it, not the built-in
		const u = new URL(location.href);
		for (const k of ["song", "jam", "bars", "feel", "bpm", "mute", "vl"]) u.searchParams.delete(k);
		u.searchParams.set("r", id);
		history.replaceState(history.state, "", u.pathname + u.search + u.hash);
		this.say("sketch_forked", { name: `${p.title}, ${when(at, true)}` });
	}
	/* edits back into the recording, a moment after the last one */
	saveBack() {
		const p = this.project;
		if (!p) return;
		clearTimeout(this._backTimer);
		this._backTimer = setTimeout(() => {
			const list = this.all();
			const at = new Date().toISOString();
			const edited = (c) => ({ at, grid: { bpm: c.bpm, beats: c.beats, steps: c.steps, bars: c.bars, notes: c.notes }, program: c.program, drums: c.drums, muted: !!c.muted });
			updateDoc(p.id, (doc) => {
				const loops = doc.tracks[0].clips || (doc.tracks[0].clips = []);
				let loop = loops.find((c) => c.id === p.loop.id);
				if (!loop) loops.push((loop = { ...p.loop }));
				loop.edited = edited(list[0]);
				loop.use = "edited";
				// the layers: as they are here now (one added here is drawn, not cut from the take; one removed here goes)
				const keep = new Set();
				list.slice(1).forEach((c, i) => {
					let id = p.ids[i + 1];
					let t = id && doc.tracks.find((x) => x.id === id);
					if (!t) {
						id = p.ids[i + 1] = "layer-" + Date.now().toString(36) + i;
						t = { id, name: ui("layer_name", { n: i + 1 }), ch: 0, role: "layer", prog: [[0, c.program]], ctl: [], notes: [], clips: [{ id, kind: "layer", of: loop.id, from: null, len: null, play: "grid", free: { len: loop.free.len, notes: [] }, grid: { ...edited(c).grid } }] };
						doc.tracks.push(t);
					}
					keep.add(id);
					t.clips[0].edited = edited(c);
					t.clips[0].use = "edited";
				});
				doc.tracks = doc.tracks.filter((x) => x.role !== "layer" || x.clips?.[0]?.of !== loop.id || keep.has(x.id));
			});
		}, 400);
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
		// more clips than this one: they play along, and say so (editing them comes later)
		const more = this.rest.others.length;
		// "1 bar · + Layer 1": the others named as the layers they are (Play says the rest)
		const bars = this.clip.bars === 1 ? ui("sketch_bars_1") : ui("sketch_bars", { n: this.clip.bars });
		const others = this.rest.others.map((_, i) => ui("sketch_layer", { n: i + 1 })).join(", ");
		this.say(more ? "sketch_opened_more" : "sketch_opened", { bars, n: this.clip.notes.length, others });
		return true;
	}
	/* one short line over the music: what to do now stays, news (copied, undone) goes after a while */
	say(key, vars) {
		const c = this.clip;
		clearTimeout(this._sayTimer);
		this.$status.value = ui(key, { n: c.notes.length, bars: c.bars, max: MAX_BARS, ...vars });
		if (!STAYS.includes(key)) this._sayTimer = setTimeout(() => (this.$status.value = ""), 5000);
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
			f.notes = [...(this.played || []), ...[...(this.held || [])].map(([midi, h]) => ({ midi, on: h.on, vel: h.vel }))];
			f.time = ms;
			return;
		}
		if (f.getAttribute("direction") !== "down") f.setAttribute("direction", "down");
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
		this.$share.disabled = busy || !this.clip.notes.length;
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
	startFrame() {
		cancelAnimationFrame(this.raf);
		const frame = () => {
			if (!this.playing && !this.recording && !this.counting) return;
			this.frame();
			this.raf = requestAnimationFrame(frame);
		};
		this.raf = requestAnimationFrame(frame);
	}
	stopAll() {
		this._unStep?.();
		this._unStep = null;
		transport.stop("sketch");
		if (this._restoreClick === false) transport.setClick(false);
		this._restoreClick = null;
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
		$b.innerHTML = icon(glyph);
		$b.setAttribute("aria-label", ui(word));
		$b.title = ui(word);
	}

	/* play: the clip loops on the shared transport until Stop */
	play() {
		if (!this.clip.notes.length) return;
		this.stopAll();
		this.removeAttribute("fresh");
		this.audio();
		const c = this.clip;
		// every clip in the link sounds together, each looping on its own length (only the first is edited here)
		const parts = this.all().filter((x) => !x.muted).map((x) => ({ x, total: x.steps * x.bars, byStep: Map.groupBy(x.notes, (n) => n.step) }));
		this._pushing = true;
		transport.setBpm(c.bpm);
		transport.setBeats(c.beats);
		transport.setStepsPerBeat(Math.max(1, Math.round(c.steps / c.beats)));
		transport.setSwing(c.swing);
		this._pushing = false;
		this.playing = true;
		this.toggleAttribute("playing", true);
		this.press(this.$play, true, "stop", "sketch_stop");
		this.showTools();
		this._unStep = this.along(parts, c);
		transport.start({ owner: "sketch", lead: 0.08 });
		studio("play", { tracks: parts.length });
		this.startFrame();
	}
	/* the tracks that sound, each looping on its own length, on the transport's steps */
	along(parts, c) {
		return transport.onStep((n, t, _dur, info) => {
			if (n < 0) return;
			const sec = (60 / info.bpm) * (c.beats / c.steps);
			for (const { x, total, byStep } of parts)
				for (const note of byStep.get(n % total) || []) {
					// our own synths (x.sound) play as their GM program here, like on any player without them
					const level = (note.vel ?? VEL) / 127;
					if (x.drums) this.sound.drum(note.midi, t, level);
					else this.sound.note(x.program, note.midi, t, note.len * sec * 0.95, level);
				}
		});
	}
	stopPlaying() {
		this.stopAll();
	}

	/* record: a bar of clicks to count in, then what you play, on the shared transport, until Stop (or MAX_BARS) */
	record() {
		this.stopAll();
		this.removeAttribute("fresh");
		this.audio();
		const pa = document.querySelector("piano-audio");
		const bpm = this.clip.bpm || this.bpm;
		this._before = this.clip;
		// what the dock plays on: a GM program, the drum kit, or one of our synths by name
		const id = pa?.selectedSoundId || "";
		const gm = id.match(/^gm-(\d+)$/);
		const { beats, steps, swing } = this.clip;
		// recording into a track among others keeps that track's instrument; a lone sketch takes the dock's
		const others = this.rest.others;
		const own = others.length ? { program: this._before.program, drums: this._before.drums, sound: this._before.sound } : { program: gm ? Number(gm[1]) : 0, drums: id === "gm-drums", sound: !gm && id && id !== "gm-drums" ? id : null };
		this.clip = tidy({ bpm, beats, steps, swing, bars: 1, ...own });
		this.selected = -1;
		this._pushing = true;
		transport.setBpm(bpm);
		transport.setBeats(beats);
		transport.setStepsPerBeat(Math.max(1, Math.round(steps / beats)));
		transport.setSwing(swing);
		this._restoreClick = transport.click;
		transport.setClick(true);
		this._pushing = false;
		this.held = new Map();
		this.played = [];
		this.counting = true;
		this.toggleAttribute("counting", true);
		this.press(this.$record, true, "stop", "sketch_stop");
		this.say("sketch_count");
		this.show(true);
		// the other tracks play along while you record into this one (muted ones don't)
		const along = others.filter((x) => !x.muted).map((x) => ({ x, total: x.steps * x.bars, byStep: Map.groupBy(x.notes, (n) => n.step) }));
		if (along.length) this._unStep = this.along(along, this.clip);
		transport.start({ owner: "sketch", countIn: beats, lead: 0.12 });
		this.downPerf = transport.perfOf(transport.t0);
		this.startFrame();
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
			const heard = transport.audibleAt();
			const step = Math.floor((heard - transport.t0) / this.stepSec);
			this.$roll.setAttribute("step", step < 0 ? -1 : step % total);
			this.showFall(Math.max(0, heard - transport.t0) * 1000);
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

	/* Save as MIDI: every clip in the link a track of its own (the sketch, then the layers), on the sketch's tempo and metre */
	saveMidi() {
		if (!this.clip.notes.length) return;
		const s = this.spec();
		saveMidi(s.name, s);
		this.say("midi_saved");
		studio("save-midi");
	}
	/* Save as audio: the same tracks rendered offline (the muted ones left out), through the same sounds and reverb */
	async saveAudio() {
		if (!this.clip.notes.length) return;
		const s = this.spec();
		s.tracks = s.tracks.filter((t, i) => !this.all()[i].muted);
		this.say("audio_rendering");
		try {
			await saveAudio(s.name, s);
			this.say("audio_saved");
			studio("save-audio");
		} catch (e) {
			this.say("audio_failed");
		}
	}
	/* every track as ticks, named; one pass of the longest (the one list both files are made from) */
	spec() {
		const clips = this.all();
		const names = clips.map((_, i) => this.trackName(i));
		const c = this.clip;
		const perStep = PPQ / (c.steps / c.beats);
		const lengthTicks = Math.max(...clips.map((x) => x.steps * x.bars)) * perStep;
		return { name: this.builtin?.title || ui("sketch_track"), bpm: c.bpm, beats: c.beats, tracks: fromGrid(clips, names), lengthTicks };
	}
	/* share: the native share sheet where there is one, else copy the link */
	async share() {
		if (!this.clip.notes.length) return;
		const text = this.text;
		if (text.length + 1 > MAX_LINK) return this.say("sketch_too_long");
		const base = this.hasAttribute("link") ? location.href.split("#")[0] : new URL(this.getAttribute("share-to") || "/tools/sketchpad", location.href).href;
		const url = `${base}#${text}`;
		studio("share");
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
