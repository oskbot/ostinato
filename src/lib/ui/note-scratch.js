import { resolve } from "$app/paths";
import { goto } from "$app/navigation";
import { subscribe as recordingOf, current, tempoAt, phrase, phraseOf, addClip, get, summary } from "../store/recordings.js";
import { transport } from "../audio/transport.js";
import { notation, setNotation, VIEWS } from "../store/notation.js";
import { quantise, encode, tidy, MAX_BARS } from "../music/clip.js";
import { appendToSketch } from "../favourite.js";
import { icon } from "./icons.js";
import { ui, pageLang } from "../i18n/index.js";
import { recordingName } from "./recording-list.js";
import "./note-view.js";

/*
  <note-scratch data-slot="tool"></note-scratch>
  Home is a scratch: everything you play here is this opening's recording,
  saved on this device as you play (store/recordings.js). One line says
  which scratch and how much, and leads to all of them (Projects and
  scratches). Under it, how to show the notes: falling (rising from the
  keys) or the app-wide notation (names, chords, staff, MIDI: the last
  phrase, a bar of it). Edit in Sketchpad takes the last phrase there, on
  the grid; it never says no (a full sketch is kept with this recording and
  the phrase starts a new one).
  With ?r=<id> in the address it shows that saved recording instead, with
  Play (it replays on the keys, in the time you played it).
  No attributes. Screen readers hear "recording" once, when the first note
  starts it, never per note.
*/
const FALL = "fall";
/* each view's face on its 44px button: a picture of what it shows; its name is the button's label */
const STAFF = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M2 6h20M2 10h20M2 14h20M2 18h20"/><ellipse cx="10" cy="16" rx="3" ry="2.2" fill="currentColor" transform="rotate(-20 10 16)"/><path d="M12.7 15.2V4" stroke-width="1.8"/></svg>`;
const FACE = { names: "C E", chord: "C7", midi: "60" };
let homeView = FALL; // this tab's choice; a notation choice is the app's

export default class NoteScratch extends HTMLElement {
	connectedCallback() {
		if (this.$fall) return;
		const lang = pageLang();
		const views = [{ id: FALL }, ...VIEWS];
		this.innerHTML = `
			<div name="head"><div name="line" lang="${lang}" data-ui>
				<span name="what">${ui("scratch_waiting")}</span>
				<a name="all" href="${resolve("/recordings")}" aria-label="${ui("scratch_all")}"><span name="long">${ui("scratch_all")}</span><span name="short">${ui("scratch_all_short")}</span>&nbsp;›</a>
			</div>
			<div name="tools" lang="${lang}" data-ui>
				<span role="group" name="views" aria-label="${ui("notes_show_as")}">${views
					.map((v) => {
						const name = ui(v.id === FALL ? "sketch_view_fall" : "view_" + v.id);
						const face = v.id === FALL ? icon("fall") : v.id === "staff" ? STAFF : `<span aria-hidden="true" translate="no">${FACE[v.id]}</span>`;
						return `<button type="button" name="view" value="${v.id}" aria-label="${name}" title="${name}">${face}</button>`;
					})
					.join("")}</span>
				<button type="button" name="edit" disabled title="${ui("scratch_edit")}">${icon("edit")}<span>${ui("scratch_edit")}</span></button>
			</div></div>
			<output aria-live="polite" lang="${lang}"></output>
			<p name="said" role="status" lang="${lang}"></p>
			<note-fall live direction="up"></note-fall>
			<note-view hidden></note-view>`;
		this.$what = this.querySelector('[name="what"]');
		this.$edit = this.querySelector('[name="edit"]');
		this.$output = this.querySelector("output");
		this.$said = this.querySelector('[name="said"]');
		this.$fall = this.querySelector("note-fall");
		this.$view = this.querySelector("note-view");
		this.querySelector('[name="views"]').addEventListener("click", (e) => {
			const b = e.target.closest("button");
			if (!b) return;
			homeView = b.value === FALL ? FALL : b.value;
			if (b.value !== FALL) setNotation(b.value);
			this.showView();
		});
		this._onNotation = () => homeView !== FALL && ((homeView = notation()), this.showView());
		document.addEventListener("notation:change", this._onNotation);
		this.showView();

		const id = new URLSearchParams(location.search).get("r");
		if (id) return this.openSaved(id);
		this.$edit.addEventListener("click", () => this.edit());
		this._unsubs = [
			recordingOf((rec) => {
				if (!rec) {
					this.$what.textContent = ui("scratch_waiting");
					this.$edit.disabled = true;
					return (this._for = null);
				}
				if (this._for !== rec.id) {
					// a new recording (or this tab's, picked up after a reload): said once
					if (this._for !== undefined || rec.tracks[0].notes.length === 1) this.$said.textContent = ui("scratch_recording");
					this._for = rec.id;
				}
				const notes = rec.tracks[0].notes;
				this.what(rec);
				this.$fall.origin = rec.origin;
				this.$fall.notes = notes;
				this.$edit.disabled = !notes.length;
				this.showNotes(notes, performance.now() - rec.origin);
				if (notes.at(-1)?.off == null) this.$output.textContent = "";
			}),
		];
	}
	disconnectedCallback() {
		this._unsubs?.forEach((u) => u());
		this._unsubs = null;
		document.removeEventListener("notation:change", this._onNotation);
		this.stop();
	}
	/* "Scratch, 07:35 · 23 notes" */
	what(doc) {
		const { n } = summary(doc);
		// on a phone the name gives way; how much stays
		this.$what.innerHTML = `<span></span><span></span>`;
		this.$what.firstChild.textContent = recordingName(doc, true);
		this.$what.lastChild.textContent = ` · ${ui(n === 1 ? "recording_note" : "recording_notes", { n })}`;
	}
	/* falling notes, or the last phrase written down the app's way */
	showView() {
		const fall = homeView === FALL;
		this.$fall.hidden = !fall;
		this.$view.hidden = fall;
		if (!fall) this.$view.setAttribute("view", homeView);
		this.querySelectorAll('button[name="view"]').forEach((b) => b.setAttribute("aria-pressed", String(b.value === homeView)));
		this.showNotes(this._notes || [], this._now || 0);
	}
	showNotes(notes, now) {
		this._notes = notes;
		this._now = now;
		if (this.$view.hidden) return;
		const last = phraseOf(notes, now);
		if (!last.length) return void this.$view.setAttribute("notes", "");
		const t0 = last[0].on;
		const { bpm, beats } = tempoAt(this._doc || current(), t0, transport);
		const steps = beats * 4;
		const grid = quantise(last.map((n) => ({ ...n, on: n.on - t0, off: n.off - t0 })), { bpm, steps, beats });
		// its last bar
		const from = Math.floor(Math.max(...grid.map((n) => n.step)) / steps) * steps;
		const bar = grid.filter((n) => n.step >= from).map((n) => ({ midi: n.midi, step: n.step - from, len: Math.min(n.len, steps - (n.step - from)) }));
		this.$view.setAttribute("notes", JSON.stringify(bar));
	}
	/* Edit in Sketchpad: the last phrase, at the recording's tempo, after what's in the sketch */
	edit() {
		const notes = phrase();
		if (!notes.length) return void (this.$output.textContent = ui("scratch_nothing"));
		const t0 = notes[0].on;
		const { bpm, beats } = tempoAt(current(), t0, transport);
		const steps = beats * 4;
		const grid = quantise(
			notes.map((n) => ({ ...n, on: n.on - t0, off: n.off - t0 })),
			{ bpm, steps, beats },
		);
		// a long phrase: its last 8 bars (all of it stays in the recording)
		const last = Math.max(...grid.map((n) => n.step));
		const cut = Math.max(0, Math.floor(last / steps) - (MAX_BARS - 1)) * steps;
		const moved = grid.filter((n) => n.step >= cut).map((n) => ({ ...n, step: n.step - cut }));
		const own = encode(tidy({ bpm, beats, steps, bars: Math.ceil((Math.max(...moved.map((n) => n.step + n.len)) || 1) / steps), notes: moved }));
		addClip(own);
		let before = null;
		try {
			before = localStorage.getItem("ostinato:sketch");
		} catch (e) {}
		let text = before && appendToSketch(before, moved);
		// the sketch is full: the phrase starts a new one; the full one is kept with this recording
		if (before && !text) addClip(before);
		if (!text) text = own;
		try {
			localStorage.setItem("ostinato:sketch", text);
		} catch (e) {}
		goto(resolve("/tools/sketchpad"));
	}

	/* the row's last button: its icon, and its words where there's room */
	face(name, key) {
		this.$edit.innerHTML = `${icon(name)}<span>${ui(key)}</span>`;
		this.$edit.title = ui(key);
	}
	/* ?r=<id>: a saved recording, still, with Play */
	async openSaved(id) {
		this.face("play", "play");
		this.$edit.setAttribute("name", "play");
		this.$edit.setAttribute("aria-pressed", "false");
		this.$fall.removeAttribute("live");
		const doc = await get(id);
		if (!doc) return void (this.$what.textContent = ui("recording_gone"));
		this._doc = doc;
		const notes = doc.tracks.flatMap((t) => t.notes).map((n) => ({ ...n, off: n.off ?? n.on + 200 })).sort((a, b) => a.on - b.on);
		this.saved = { notes, end: Math.max(0, ...notes.map((x) => x.off)) };
		this.$fall.notes = notes;
		this.$fall.time = this.saved.end;
		this.what(doc);
		this.showNotes(notes, this.saved.end);
		this.$edit.disabled = !notes.length;
		this.$edit.addEventListener("click", () => (this._raf ? this.stop() : this.play()));
	}
	/* replay in the time it was played, on the keys (as demo notes: not recorded again; again: a loop going on keeps its own sound) */
	play() {
		const { notes, end } = this.saved;
		const t0 = performance.now() - (notes[0]?.on ?? 0) + 300;
		let i = 0;
		this.face("stop", "sketch_stop");
		this.$edit.setAttribute("aria-pressed", "true");
		const frame = () => {
			const at = performance.now() - t0;
			while (i < notes.length && notes[i].on <= at) {
				const x = notes[i++];
				document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [x.midi], duration: Math.max(80, x.off - x.on), again: true } }));
			}
			this.$fall.time = at;
			if (at > end + 500) return this.stop();
			this._raf = requestAnimationFrame(frame);
		};
		this._raf = requestAnimationFrame(frame);
	}
	stop() {
		if (!this._raf) return;
		cancelAnimationFrame(this._raf);
		this._raf = 0;
		this.$fall.time = this.saved.end;
		this.face("play", "play");
		this.$edit.setAttribute("aria-pressed", "false");
	}
}
