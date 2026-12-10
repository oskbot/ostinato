import { resolve } from "$app/paths";
import { goto, replaceState } from "$app/navigation";
import { subscribe as recordingOf, current, tempoAt, phrase, addClip, get, summary, isOwn, pause, programAt } from "../store/recordings.js";
import { transport } from "../audio/transport.js";
import { player } from "../audio/player.js";
import { replayProject, REPLAY_LEAD } from "../music/loop.js";
import { notation, setNotation } from "../store/notation.js";
import { quantise, encode, tidy, MAX_BARS } from "../music/clip.js";
import { appendToSketch } from "../favourite.js";
import { icon } from "./icons.js";
import { ui, pageLang } from "../i18n/index.js";
import { recordingName, when } from "./recording-list.js";
import "./note-trail.js";
import "./scratch-loop.js";
import "./view-pick.js";

/*
  <note-scratch data-slot="tool"></note-scratch>
  Home is a scratch: everything you play here is this opening's recording,
  saved on this device as you play (store/recordings.js). One line says
  which scratch and how much, and leads to all of them (Projects and
  scratches). Beside it, how to show the notes, one <view-pick>: falling
  (rising from the keys) or the app-wide notation (names, chords, staff,
  MIDI: the last phrase, a bar of it). Before the first note it shows only
  "Play any key" (reflects fresh; the rest keeps its place, unseen). Edit in Sketchpad takes the last phrase there, on
  the grid; it never says no (a full sketch is kept with this recording and
  the phrase starts a new one).
  With ?r=<id> in the address it shows that saved recording instead, with
  Play (it replays on the keys, in the time you played it).
  No attributes. Screen readers hear "recording" once, when the first note
  starts it, never per note.
*/
const FALL = "fall";
const VIEW_IDS = ["fall", "names", "chord", "staff", "midi"];
let homeView = FALL; // this tab's choice; a notation choice is the app's
/* each view, drawn by: the falling notes (with names or numbers over their keys), or the trail (chord, staff) */
const LABELS = { names: "names", midi: "midi" };

export default class NoteScratch extends HTMLElement {
	connectedCallback() {
		if (this.$fall) return void this.placeLoop();
		const lang = pageLang();
		this.innerHTML = `
			<div name="head"><div name="line" lang="${lang}" data-ui>
				<span name="what">${ui("scratch_waiting")}</span>
				<a name="all" href="${resolve("/recordings")}" aria-label="${ui("scratch_all")}"><span name="long">${ui("scratch_all")}</span><span name="short">${ui("scratch_all_short")}</span>&nbsp;›</a>
			</div>
			<div name="tools" lang="${lang}" data-ui>
				<view-pick views="fall names chord staff midi"></view-pick>
				<scratch-loop></scratch-loop>
				<button type="button" name="edit" disabled title="${ui("scratch_edit")}" aria-label="${ui("scratch_edit")}">${icon("edit")}</button>
			</div></div>
			<output aria-live="polite" lang="${lang}"></output>
			<p name="said" role="status" lang="${lang}"></p>
			<note-fall live direction="up"></note-fall>
			<note-trail hidden live></note-trail>`;
		this.$what = this.querySelector('[name="what"]');
		this.$edit = this.querySelector('[name="edit"]');
		this.$output = this.querySelector("output");
		this.$said = this.querySelector('[name="said"]');
		this.$fall = this.querySelector("note-fall");
		this.$trail = this.querySelector("note-trail");
		this.$pick = this.querySelector("view-pick");
		this.$pick.addEventListener("view:change", (e) => {
			const v = e.detail.view;
			homeView = v;
			if (v !== FALL) setNotation(v);
			this.showView();
			// the view goes in the address, so a link opens it as you see it (no new history entry)
			const u = new URL(location.href);
			u.searchParams.set("view", v);
			try {
				replaceState(u, {});
			} catch (e) {
				history.replaceState(history.state, "", u);
			}
		});
		// a link's view wins for this page; the app-wide setting stays as it is
		const linked = new URLSearchParams(location.search).get("view");
		if (VIEW_IDS.includes(linked)) homeView = linked;
		this._onNotation = () => homeView !== FALL && ((homeView = notation()), this.showView());
		document.addEventListener("notation:change", this._onNotation);
		this.showView();

		const id = new URLSearchParams(location.search).get("r");
		if (id) return (this.setAttribute("saved", ""), this.openSaved(id));
		this.placeLoop();
		// the pencil opens this scratch in the Sketchpad: its loop and layers as tracks, edits saved back into it
		this.$edit.addEventListener("click", () => current() && goto(resolve("/tools/sketchpad") + "?r=" + encodeURIComponent(current().id)));
		this._unsubs = [
			recordingOf((rec) => {
				// before your first own note: only "Play any key"; the rest keeps its place, unseen
				const own = !!rec?.tracks[0].notes.some(isOwn);
				// said once, when your first note starts this scratch (not after a reload, not for the app's sounds)
				if (own && this.hasAttribute("fresh") && this._seen === false) this.$said.textContent = ui("scratch_recording");
				this._seen = own;
				this.toggleAttribute("fresh", !own);
				if (!rec) {
					this.$what.textContent = ui("scratch_waiting");
					this.$edit.disabled = true;
					return;
				}
				const notes = rec.tracks[0].notes;
				if (own) this.what(rec);
				else this.$what.textContent = ui("scratch_waiting");
				this.showNotes(notes, { origin: rec.origin });
				this.$edit.disabled = !own;
				if (notes.at(-1)?.off == null) this.$output.textContent = "";
			}),
		];
	}
	/* ↻ lives in the top bar's loop slot while this is on the page (beside its tools where there's no such bar) */
	placeLoop() {
		if (this.hasAttribute("saved")) return;
		this.$loop ||= this.querySelector("scratch-loop") || document.createElement("scratch-loop");
		// home's flow goes with it (it may be upgraded only once it's in the top bar)
		this.$loop.toggleAttribute("flow", this.hasAttribute("flow"));
		const slot = document.querySelector('body > div > header [name="loop"]');
		if (slot) slot.prepend(this.$loop);
		else this.querySelector('[name="tools"]').append(this.$loop);
	}
	disconnectedCallback() {
		this.$loop?.remove();
		this._unsubs?.forEach((u) => u());
		this._unsubs = null;
		document.removeEventListener("notation:change", this._onNotation);
		this.stop();
	}
	/* "Scratch, 07:35 · 23 notes" */
	what(doc) {
		const { n } = summary(doc);
		// called on every note on and off: write the line only when it says something new
		const count = ` · ${ui(n === 1 ? "recording_note" : "recording_notes", { n })}`;
		const said = [doc.id, doc.title, pageLang()].join("|");
		if (said === this._said && this.$what.childElementCount) {
			if (this.$what.lastChild.textContent !== count) this.$what.lastChild.textContent = count;
			return;
		}
		this._said = said;
		// on a phone the name gives way; how much stays
		this.$what.innerHTML = `<span></span><span></span>`;
		const name = recordingName(doc, true);
		// an untitled scratch: "Scratch, " then its time; where the row is tight the word gives way (still read out), the time names it
		const date = !doc.title && when(doc.startedAt, true);
		if (date && name.endsWith(date)) {
			this.$what.firstChild.innerHTML = `<span name="word"></span><span name="time"></span>`;
			this.$what.firstChild.firstChild.textContent = name.slice(0, -date.length);
			this.$what.firstChild.lastChild.textContent = date;
		} else this.$what.firstChild.textContent = name;
		this.$what.lastChild.textContent = count;
	}
	/* falling notes (names or numbers over their keys), or the trail: the chord now, or a staff */
	showView() {
		const trail = homeView === "chord" || homeView === "staff";
		this.$fall.hidden = trail;
		this.$trail.hidden = !trail;
		if (trail) this.$trail.setAttribute("view", homeView);
		LABELS[homeView] ? this.$fall.setAttribute("labels", LABELS[homeView]) : this.$fall.removeAttribute("labels");
		this.$pick.setAttribute("value", homeView);
	}
	/* the notes both views draw, on one clock: live (origin) or a replay's playhead (time) */
	showNotes(notes, { origin, time } = {}) {
		this.$fall.notes = notes;
		// every view shows the app's sounds too (a loop's passes): hollow beside yours
		this.$trail.notes = notes;
		if (origin != null) this.$fall.origin = this.$trail.origin = origin;
		if (time != null) this.$fall.time = this.$trail.time = time;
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
		const own = encode(tidy({ bpm, beats, steps, bars: Math.ceil((Math.max(...moved.map((n) => n.step + n.len)) || 1) / steps), program: programAt(current(), t0) ?? 0, notes: moved }));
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
		this.$edit.innerHTML = icon(name);
		this.$edit.setAttribute("aria-label", ui(key));
		this.$edit.title = ui(key);
	}
	/* ?r=<id>: a saved recording, still, with Play */
	async openSaved(id) {
		this.face("play", "play");
		this.$edit.setAttribute("name", "play");
		this.$edit.setAttribute("aria-pressed", "false");
		this.$fall.removeAttribute("live");
		this.$trail.removeAttribute("live");
		const doc = await get(id);
		if (!doc) return void (this.$what.textContent = ui("recording_gone"));
		this._doc = doc;
		const notes = doc.tracks.flatMap((t) => t.notes).map((n) => ({ ...n, off: n.off ?? n.on + 200, program: programAt(doc, n.on) ?? undefined })).sort((a, b) => a.on - b.on);
		this.saved = { notes, end: Math.max(0, ...notes.map((x) => x.off)) };
		this.showNotes(notes, { time: this.saved.end });
		this.what(doc);
		this.$edit.disabled = !notes.length;
		this.$edit.addEventListener("click", () => (this._raf ? this.stop() : this.play()));
	}
	/* replay in the time it was played, on the keys (as demo notes: not recorded again; again: a loop going on keeps its own sound).
	   A project played once on the player: it rides a clock that's going (the click, a loop), else starts it and lets go after */
	play() {
		const { notes } = this.saved;
		pause(true); // a replay is not played again into this tab's scratch
		const first = notes[0]?.on ?? 0;
		this.face("stop", "sketch_stop");
		this.$edit.setAttribute("aria-pressed", "true");
		this._shows = new Set();
		const later = (t, fn) => {
			const id = setTimeout(() => (this._shows.delete(id), fn()), Math.max(0, transport.perfOf(t) - performance.now()));
			this._shows.add(id);
		};
		this._t0 = null;
		player.play(replayProject(notes, { bpm: transport.bpm, stepsPerBeat: transport.stepsPerBeat }), {
			owner: "replay",
			ride: true,
			quiet: true,
			lead: 0.02,
			// each note on the keys when it's heard, as it sounded: its own length, sound and velocity
			sink: (n, _track, at) => later(at, () => document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [n.midi], duration: n.ms, again: true, program: n.program, velocity: n.vel } }))),
			onPass: (t) => (this._t0 = t),
			onEnd: (t) => later(t, () => this.stop()),
		});
		this._clock = transport.owner;
		// the clock it rides stops, or someone else takes it: the replay stops too
		this._unClock = transport.subscribe((s) => this._raf && (!s.running || s.owner !== this._clock) && this.stop());
		// every view follows the playhead, not only the falling notes
		const frame = () => {
			const since = this._t0 == null ? 0 : (transport.audibleAt() - this._t0) * 1000;
			this.$fall.time = this.$trail.time = first - REPLAY_LEAD + Math.max(0, since);
			this._raf = requestAnimationFrame(frame);
		};
		this._raf = requestAnimationFrame(frame);
	}
	stop() {
		if (!this._raf) return;
		cancelAnimationFrame(this._raf);
		this._raf = 0;
		this._unClock?.();
		player.stop("replay");
		this._shows?.forEach(clearTimeout);
		setTimeout(() => pause(false), 2000); // its last notes still sounding
		this.$fall.time = this.$trail.time = this.saved.end;
		this.face("play", "play");
		this.$edit.setAttribute("aria-pressed", "false");
	}
}
