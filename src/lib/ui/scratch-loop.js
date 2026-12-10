import { resolve } from "$app/paths";
import { current, subscribe, addLoop, appNote, loopOf, clickAt, tempoAt, isOwn, phraseOf, layersOf, addLayer, removeLayer, effective, useVersion, programAt } from "../store/recordings.js";
import { loopClip, onsets, layerClip, loopTracks } from "../music/loop.js";
import { encode, tidy, fits } from "../music/clip.js";
import { transport } from "../audio/transport.js";
import { player } from "../audio/player.js";
import { FLOW_STYLE } from "./scratch-loop-style.js";
import { openWindow, dropWindow, windowOf, carry, uncarry, carrying, passed } from "../audio/session.js";
import { icon } from "./icons.js";
import { soundRegistry } from "../piano/sound-registry.js";
import { ui } from "../i18n/index.js";
import { when, recordingName } from "./recording-list.js";
import { studio } from "../studio.js";
import { saveMidi, saveAudio } from "./save-midi.js";
import { exportSpec } from "../music/export.js";

/*
  <scratch-loop></scratch-loop>
  Home's ↻: loop a phrase of this scratch. A tap loops the last phrase you
  played (your own notes) at once on the shared transport, and keeps it in the
  recording (track 1's clips, music/loop.js): in the timing you played it when
  the click was off, snapped to the click's grid when it was on. Tapped while it
  loops, it opens a popover: Start and End a note earlier or later, Last phrase,
  Share (a Sketchpad link of the loop on the grid; said in words when it's too
  long for a link), and Record a layer: one pass of the loop from now, what you
  play over it becomes a layer, its own track (role "layer"), that plays with
  the loop at once; each layer listed with ✕ to drop it (Undo for a few
  seconds); the link carries the loop and its layers as clips. Stopping is the piano bar's: its stop, named by the scratch
  ("Stop loop: 10:46 AM"), shows while it loops (player:state), and notes:stop stops it. After a reload the kept loop plays again
  on the first tap. Reflects: playing.
*/
const OWNER = "scratch-loop";
const FLOW_QUIET = 1200; // flow (home): the quiet after a phrase before it answers
const FLOW_MIN = 3; // notes in a phrase
const FLOW_LETGO = 2; // passes you don't play in before it lets go
const FLOW_LONG = 12000; // a phrase longer than this isn't answered
const FLOW_LETGO_MS = 5000; // and at least this long, so a short loop doesn't drop you mid-thought
const LOOP_SHOWN = 120000; // its notes land in the scratch for 2 minutes from each start, as the dock's loop does (store/recordings.js)
const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}.${Math.floor((ms % 1000) / 100)}`;
let n = 0;
/* the loop that plays, kept by the module, not the element: it goes on while home is away (the Project view, a
   reading page), and the next <scratch-loop> picks it up (audio/session.js carries it). el: the view on screen, or null */
let live = null;

/* the sound the dock plays on now: its program (the keys' channel may not exist yet, so ask the sound itself) and whether it is the drum kit */
const dockSound = () => {
	const id = document.querySelector("piano-audio")?.selectedSoundId;
	const program = soundRegistry.get(id)?.program;
	return { program: Number.isInteger(program) ? program : 0, drums: id === "gm-drums" };
};

/* the loop stops: its sound and the notes still to land in the scratch */
const shows = new Set();
function stopLive() {
	live = null;
	dropWindow("layer");
	player.stop(OWNER);
	shows.forEach(clearTimeout);
	shows.clear();
}

export default class ScratchLoop extends HTMLElement {
	connectedCallback() {
		if (this.$b) return;
		const id = `scratch-loop-${++n}`;
		this.innerHTML = `<button type="button" name="loop" aria-pressed="false" aria-expanded="false" popovertarget="${id}">${icon("repeat")}</button>
			<section id="${id}" popover="manual">
				<button type="button" name="stop">${icon("stop")} ${ui("loop_stop")}</button>
				${["from", "to"].map((end) => {
					const what = ui(end === "from" ? "loop_start" : "loop_end");
					return `<div role="group" name="${end}" aria-label="${what}"><span aria-hidden="true">${what}</span><button type="button" name="${end}-" aria-label="${ui("loop_earlier", { what })}">${icon("left")}</button><output aria-live="polite"></output><button type="button" name="${end}+" aria-label="${ui("loop_later", { what })}">${icon("right")}</button></div>`;
				}).join("")}
				<div role="group" name="version" aria-label="${ui("loop_version")}" hidden><button type="button" name="played" aria-pressed="false">${ui("loop_as_played")}</button><button type="button" name="edited" aria-pressed="false">${ui("loop_edited")}</button></div>
				<button type="button" name="record">${icon("record")} ${ui("layer_record")}</button>
				<ul name="layers"></ul>
				<menu><button type="button" name="last">${ui("loop_last_phrase")}</button><button type="button" name="share-open" aria-expanded="false">${icon("share")} ${ui("loop_share")}</button></menu>
				<div name="share-menu" hidden><button type="button" name="share">${icon("link")} ${ui("sketch_share_link")}</button><button type="button" name="midi">${icon("download")} ${ui("save_midi")}</button><button type="button" name="audio">${icon("download")} ${ui("save_audio")}</button></div>
				<p name="said" role="status"></p>
			</section>`;
		this.$b = this.querySelector('button[name="loop"]');
		this.$pop = this.querySelector("section");
		this.$said = this.querySelector('[name="said"]');
		// the button starts the loop; only while it loops does it open the popover
		// in flow (home) it answers by itself, and the button is only its hush
		this.$b.addEventListener("click", (e) => {
			if (this.playing && !this.flow) return; // popovertarget toggles it
			e.preventDefault();
			if (this.flow) return this.stop();
			this.start();
		});
		this.$pop.addEventListener("beforetoggle", (e) => {
			const open = e.newState === "open";
			if (open && (!this.playing || this.flow)) return e.preventDefault?.();
			this.$b.setAttribute("aria-expanded", String(open));
			if (!open) return;
			const r = this.$b.getBoundingClientRect();
			this.$pop.style.setProperty("--pick-top", `${Math.round(r.bottom + 6)}px`);
			this.$pop.style.setProperty("--pick-right", `${Math.max(4, Math.round(innerWidth - r.right))}px`);
			this.$said.textContent = "";
			this.show();
		});
		// too wide to hang from the button's right edge: keep it on the screen
		this.$pop.addEventListener("toggle", (e) => {
			if (e.newState !== "open") return;
			const p = this.$pop.getBoundingClientRect();
			if (p.left < 4) this.$pop.style.setProperty("--pick-right", `${Math.max(4, Math.round(innerWidth - p.width - 4))}px`);
		});
		this.$pop.addEventListener("click", (e) => {
			const b = e.target.closest("button");
			if (!b) return;
			// Share opens its three ways out, as the Sketchpad's does
			if (b.name === "share-open") {
				const m = this.querySelector('[name="share-menu"]');
				m.hidden = !m.hidden;
				return b.setAttribute("aria-expanded", String(!m.hidden));
			}
			if (b.name === "stop") return this.stop();
			if (b.name === "share") return this.share();
			if (b.name === "midi") return this.saveMidi();
			if (b.name === "audio") return this.saveAudio();
			if (b.name === "record") return this.record();
			if (b.name === "played" || b.name === "edited") return this.version(b.name);
			if (b.name === "drop") return this.drop(b.value);
			if (b.name === "undo") return this.undoDrop();
			if (b.name === "last") return this.start({ fresh: true });
			const [end, dir] = [b.name.slice(0, -1), b.name.endsWith("+") ? 1 : -1];
			this.trim(end, dir);
		});
		this._stop = () => this.stop();
		document.addEventListener("notes:stop", this._stop);
		this._outside = (e) => this.$pop.matches(":popover-open") && !this.contains(e.target) && this.$pop.hidePopover();
		document.addEventListener("pointerdown", this._outside);
		this.adopt();
		this._unT = transport.subscribe((s) => this.playing && (s.owner !== OWNER || !s.running) && this.stop(true));
		this._unR = subscribe(() => this.show());
		this.show();
		// home (<note-scratch flow>): call and response, no buttons (see flowListen); a lesson's scratch loops on a tap
		if (this.hasAttribute("flow")) this.flowStart();
	}
	disconnectedCallback() {
		this._unF?.();
		clearTimeout(this._quiet);
		this.$strip?.remove();
		document.removeEventListener("notes:stop", this._stop);
		document.removeEventListener("pointerdown", this._outside);
		this._unT?.();
		this._unR?.();
		// the loop goes on without this view (the session carries it); a recording layer is cut when its pass ends
		if (this.playing && live?.el === this) live.el = null;
		else this.stop();
		this.$b = null;
	}
	/* back on a page with this view while the loop still plays (it went on without it): pick it up, no restart */
	adopt() {
		if (!live || live.el || !carrying(OWNER) || !player.isPlaying(OWNER)) return;
		live.el = this;
		Object.assign(this, { playing: true, loop: live.loop, total: live.total, project: live.project, program: live.program, drums: live.drums, _pass: live.pass });
		this.show();
		queueMicrotask(() => this.flow && this.flowDraw());
	}
	/* the take's own notes, and the loop kept in it */
	get own() {
		return current()?.tracks[0].notes.filter(isOwn) || [];
	}
	/* the loop is named by its scratch: "10:46 AM", or the scratch's name */
	label() {
		const doc = current();
		return doc ? doc.title || when(doc.startedAt, true) : "";
	}
	show() {
		if (!this.$b) return;
		const loop = loopOf(current());
		this.toggleAttribute("playing", !!this.playing);
		// there once there's a phrase to loop; in flow only while it answers (as its stop)
		this.toggleAttribute("ready", !!this.playing || (!this.flow && this.own.length >= FLOW_MIN));
		if (this.flow) {
			this.$b.innerHTML = icon(this.playing ? "stop" : "repeat");
			this.$b.removeAttribute("aria-pressed");
			this.$b.removeAttribute("aria-expanded");
			this.$b.setAttribute("aria-label", ui("loop_stop"));
			this.$b.title = ui("loop_stop");
			return;
		}
		this.$b.setAttribute("aria-pressed", String(!!this.playing));
		const s = this.playing ? ui("loop_edit", { name: this.label(this.loop) }) : loop ? ui("loop_name", { name: this.label(loop) }) : ui("loop_last_phrase");
		this.$b.setAttribute("aria-label", s);
		this.$b.title = s;
		const l = this.loop;
		if (l) {
			this.querySelector('[name="from"] output').textContent = mmss(l.from);
			this.querySelector('[name="to"] output').textContent = mmss(l.to);
			const rec = this.querySelector('button[name="record"]');
			rec.disabled = !!this.recording;
			rec.toggleAttribute("aria-busy", !!this.recording);
			const layers = layersOf(current(), l.id);
			const key = layers.map((t) => t.id).join();
			if (key !== this._layersKey) {
				this._layersKey = key;
				const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
				this.querySelector('[name="layers"]').innerHTML = layers
					.map((t) => `<li><span>${esc(t.name)}</span><button type="button" name="drop" value="${esc(t.id)}" aria-label="${esc(ui("layer_remove", { name: t.name }))}" title="${esc(ui("layer_remove", { name: t.name }))}">${icon("close")}</button></li>`)
					.join("");
			}
		}
		this.toggleAttribute("recording", !!this.recording);
		// edited in the Sketchpad: switch between that and as played (both kept)
		const kept = loopOf(current());
		const v = this.querySelector('[name="version"]');
		v.hidden = !kept?.edited;
		if (kept?.edited) for (const b of v.querySelectorAll("button")) b.setAttribute("aria-pressed", String((kept.use === "edited") === (b.name === "edited")));
	}
	/* cut a loop: the last phrase, or the kept one when it's from that phrase still */
	cut({ fresh = false } = {}) {
		const doc = current();
		const own = this.own;
		if (!doc || !own.length) return null;
		const end = performance.now() - doc.origin;
		const phrase = phraseOf(own, end);
		const kept = loopOf(doc);
		if (kept && !fresh && kept.from >= phrase[0].on) return kept;
		return this.make(phrase[0].on, phrase.at(-1).on, kept?.id);
	}
	make(from, to, id) {
		const doc = current();
		const own = this.own.map((n) => ({ ...n, off: n.off ?? performance.now() - doc.origin }));
		const click = clickAt(doc, from);
		const { bpm, beats } = tempoAt(doc, from, transport);
		const loop = { id: id || Date.now().toString(36), kind: "loop", ...loopClip(own, { from, to, click, bpm, beats }), ...dockSound(), ...(programAt(doc, from) != null && { program: programAt(doc, from) }) };
		addLoop(loop);
		return loop;
	}
	start(opts) {
		const loop = this.cut(opts);
		if (!loop) return;
		this.play(loop);
	}
	trim(end, dir) {
		const l = this.loop;
		if (!l) return;
		const all = onsets(this.own);
		const i = all.indexOf(l[end]);
		const next = all[Math.max(0, Math.min(all.length - 1, i + dir))];
		const from = end === "from" ? Math.min(next, l.to) : l.from;
		const to = end === "to" ? Math.max(next, l.from) : l.to;
		if (from === l.from && to === l.to) return;
		this.play(this.make(from, to, l.id));
		this.$said.textContent = "";
	}
	/* on the transport: a free loop sets the tempo so the loop is whole beats, and plays each note at its own time */
	play(loop) {
		this.stop(true, true);
		// edited in the Sketchpad and chosen: that version, its own sound; else as played, on the dock's sound
		const eff = effective(loop);
		this.program = eff !== loop ? eff.program : loop.program ?? dockSound().program;
		this.drums = eff !== loop ? eff.drums : loop.drums ?? dockSound().drums;
		let total;
		if (eff.play === "free") {
			// whole beats near the bar's tempo, so the click (if you turn it on) lines up with the loop
			const L = loop.free.len;
			let beats = Math.max(1, Math.round(L / (60000 / transport.bpm)));
			while ((60000 * beats) / L > 240) beats--;
			while ((60000 * beats) / L < 40) beats++;
			transport.setBpm(Math.round(((60000 * beats) / L) * 100) / 100);
			transport.setStepsPerBeat(4);
			transport.setSwing(0.5);
			total = beats * 4;
		} else {
			const g = eff.grid;
			transport.setBpm(g.bpm);
			transport.setBeats(g.beats);
			transport.setStepsPerBeat(Math.max(1, Math.round(g.steps / g.beats)));
			total = g.steps * g.bars;
		}
		this.total = total;
		this.loop = loop;
		this.schedule();
		this.playing = true;
		const since = performance.now();
		const label = this.label(loop);
		const me = (live = { el: this, loop, total, project: this.project, program: this.program, drums: this.drums, pass: null });
		player.play(this.project, {
			owner: OWNER,
			state: { label: this.label(loop), project: `take:${current()?.id}` },
			lead: 0.08,
			quiet: true, // the tempo and metre are set above, the free loop's fitted
			fade: false, // a loop's last notes ring out when it stops
			onPass: (t) => {
				// handed over at this downbeat (the Sketchpad takes it): nothing more from here
				if (passed(OWNER, t)) return void player.update(OWNER, { tracks: [] });
				me.pass = t; // when a pass begins (for a layer's fold)
				if (me.el) me.el._pass = t;
				if (me.el?.flow) me.el.flowPass(t);
			},
			// what it plays lands in the scratch as the app's notes, when it's heard, so every view shows each pass
			onNote: (n, _track, at, dur) => {
				if (performance.now() - since >= LOOP_SHOWN) return;
				const on = transport.perfOf(at);
				const note = { midi: n.midi, on, off: on + dur * 1000, vel: n.vel ?? 100, label };
				const id = setTimeout(() => (shows.delete(id), appNote(note)), Math.max(0, on - performance.now()));
				shows.add(id);
			},
		});
		carry(OWNER, () => (live?.el ? live.el.stop(true) : stopLive()));
		studio("loop", { layers: layersOf(current(), loop.id).length });
		this._pass = me.pass = transport.t0;
		this.show();
	}
	/* what sounds, as a project for the player: the loop and every layer on it, a track each, every
	   note at its own place in its step (a free loop's step is fractional), one pass the loop's length */
	schedule() {
		const loop = this.loop;
		const total = this.total;
		const eff = effective(loop);
		const parts = [
			{ clip: eff },
			...layersOf(current(), loop.id)
				.map((t) => {
					const c = effective(t.clips[0]);
					return c !== t.clips[0] ? { clip: c, program: c.program, drums: c.drums, muted: c.muted } : { clip: c, program: t.prog?.[0]?.[1] };
				})
				.filter((x) => !x.muted),
		];
		this.project = {
			bpm: transport.bpm,
			beats: transport.beats,
			stepsPerBeat: transport.stepsPerBeat,
			len: total,
			tracks: loopTracks(parts, { loop, free: eff.play === "free", total, program: this.program, drums: this.drums }),
		};
		if (this.playing) player.update(OWNER, this.project);
		if (live?.el === this) live.project = this.project;
	}
	async version(use) {
		const doc = current();
		const l = loopOf(doc);
		if (!doc || !l?.edited) return;
		await useVersion(doc.id, l.id, use);
		const kept = loopOf(current());
		if (this.playing) this.play(kept);
		this.show();
	}
	/* one pass of the loop, from now: what you play becomes a layer on it, then plays with it at once */
	/* a layer is a window on the take (audio/session.js): one pass from now, then cut and kept */
	get recording() {
		return windowOf("layer");
	}
	record() {
		if (!this.playing || this.recording) return;
		const doc = current();
		const sec = 60 / transport.bpm / transport.stepsPerBeat;
		const period = this.total * sec * 1000;
		const now = performance.now();
		const pass0 = transport.perfOf(this._pass ?? transport.t0) - doc.origin;
		openWindow({ owner: "layer", from: now, until: now + period + 150, layer: { from: now - doc.origin, period, pass0 }, onClose: (notes, w) => this.endRecord(notes, w.layer) });
		this.$said.textContent = ui("layer_recording");
		this.show();
	}
	endRecord(notes, r) {
		const doc = current();
		if (!r || !doc || !this.loop) return this.show();
		const clip = { id: Date.now().toString(36), kind: "layer", of: this.loop.id, ...layerClip(notes, { ...r, loop: this.loop }) };
		if (!clip.free.notes.length) {
			this.$said.textContent = ui("layer_empty");
			return this.show();
		}
		const count = (doc.tracks || []).filter((t) => t.role === "layer").length + 1;
		const name = ui("layer_name", { n: count });
		addLayer({ id: "layer-" + clip.id, name, program: this.program, clip });
		studio("layer");
		this.schedule();
		this.$said.textContent = ui("layer_added", { name });
		this.show();
	}
	drop(id) {
		this.gone = removeLayer(id);
		if (!this.gone) return;
		this.schedule();
		this.$said.innerHTML = "";
		this.$said.append(ui("layer_removed", { name: this.gone.name }) + " ");
		const undo = Object.assign(document.createElement("button"), { type: "button", name: "undo", textContent: ui("sketch_undo") });
		this.$said.append(undo);
		clearTimeout(this._undoTimer);
		this._undoTimer = setTimeout(() => {
			if (this.$said.contains(undo)) this.$said.textContent = "";
			this.gone = null;
		}, 6000);
		this.show();
	}
	undoDrop() {
		const t = this.gone;
		if (!t) return;
		this.gone = null;
		addLayer({ id: t.id, name: t.name, program: t.prog?.[0]?.[1] ?? 0, clip: t.clips[0] });
		this.schedule();
		this.$said.textContent = "";
		this.show();
	}
	stop(quiet = false, keepPopover = false) {
		dropWindow("layer");
		if (!this.playing) return;
		this.playing = false;
		uncarry(OWNER);
		stopLive();
		if (this.flow) this.flowStopped();
		if (!keepPopover && this.$pop?.matches(":popover-open")) this.$pop.hidePopover();
		this.show();
	}
	/* flow (home, <note-scratch flow>): you play a phrase and stop; after a beat of quiet it plays it back, looping.
	   A pass you play in becomes a layer by itself; two passes you don't, and it lets go. Over the
	   canvas a strip shows the loop's span, its playhead and its layers stacked, with Undo for the
	   last layer; the bar's stop hushes it. */
	flowStart() {
		this.flow = true;
		// only what you play from here: notes from a lesson a moment ago aren't answered on arriving home
		const doc = current();
		this._flowFrom = doc ? performance.now() - doc.origin : -Infinity;
		if (!document.getElementById("flow-strip-style"))
			document.head.append(Object.assign(document.createElement("style"), { id: "flow-strip-style", textContent: FLOW_STYLE }));
		this.$strip = document.createElement("flow-strip");
		this.$strip.innerHTML = `<div name="span" aria-hidden="true"><i name="head"></i></div><span name="what" role="status"></span><button type="button" name="undo" aria-label="${ui("flow_undo")}" title="${ui("flow_undo")}" hidden>${icon("undo")}<span>${ui("sketch_undo")}</span></button>`;
		document.querySelector("note-scratch:not([saved])")?.querySelector('[name="head"]')?.after(this.$strip);
		this.$strip.querySelector('[name="undo"]').addEventListener("click", () => {
			const last = layersOf(current(), this.loop?.id).at(-1);
			if (last && removeLayer(last.id)) (this.schedule(), this.flowDraw());
		});
		this._unF = subscribe(() => this.flowListen());
		this.show();
	}
	/* after your last note lets go, wait a beat of quiet, then answer */
	flowListen() {
		if (this.playing) return;
		clearTimeout(this._quiet);
		const own = this.own.filter((n) => n.on > this._flowFrom);
		if (own.length < FLOW_MIN || own.some((n) => n.off == null)) return;
		this._quiet = setTimeout(() => this.flowAnswer(), FLOW_QUIET);
	}
	flowAnswer() {
		const doc = current();
		if (this.playing || !doc) return;
		// the phrase: since the last quiet as long as the one that brought us here
		const p = phraseOf(this.own.filter((n) => n.on > this._flowFrom), performance.now() - doc.origin, FLOW_QUIET);
		// a few notes over a second or more: a phrase (a stray key or two stays silence)
		if (p.length < FLOW_MIN || p.at(-1).on - p[0].on < 600) return;
		// too long to be a loop; uneven is fine: a free loop keeps your timing, rubato and all
		if (p.at(-1).on - p[0].on > FLOW_LONG) return;
		// the band (or a lesson) keeps the clock: no answer over it
		if (transport.running && transport.owner != null && transport.owner !== OWNER) return;
		this._passAt = null;
		this._pass0 = null;
		this._silent = 0;
		this._quietFrom = null;
		this._solo = null;
		this.play(this.make(p[0].on, p.at(-1).on));
		this.flowDraw();
	}
	/* each pass: the one before becomes a layer if you played in it; two quiet ones and it lets go */
	flowPass(t) {
		const at = transport.perfOf(t);
		const prev = this._passAt;
		this._passAt = at;
		this._pass0 ??= at; // the base loop's first pass: every layer's passes count from it
		if (prev == null) return;
		setTimeout(() => this.flowLayer(prev, at), Math.max(0, at - performance.now()) + 150);
	}
	flowLayer(from, to) {
		const doc = current();
		if (!doc || !this.playing || !this.loop) return;
		const f = from - doc.origin;
		const period = to - from;
		const own = this.own.filter((n) => n.on >= f && n.on < f + period).map((n) => ({ ...n, off: n.off ?? performance.now() - doc.origin }));
		if (!own.length) {
			this._solo = null; // a pass sat out: the next one you play in is a new layer
			this._quietFrom ??= from;
			if (++this._silent >= FLOW_LETGO && to - this._quietFrom >= FLOW_LETGO_MS) this.stop();
			return;
		}
		this._silent = 0;
		this._quietFrom = null;
		// back-to-back passes are one solo, as long as you keep playing: a whole number of base loops
		// from the pass it started on, so it stays in phase (it loops on its own length, the base on its)
		const solo = this._solo || { from: f, passes: 0 };
		solo.passes++;
		const notes = this.own.filter((n) => n.on >= solo.from && n.on < f + period).map((n) => ({ ...n, off: n.off ?? performance.now() - doc.origin }));
		const clip = { id: Date.now().toString(36), kind: "layer", of: this.loop.id, ...layerClip(notes, { from: solo.from, period, pass0: this._pass0 - doc.origin, loop: this.loop, passes: solo.passes }) };
		// its latest pass replaces the layer it started
		const was = solo.id && removeLayer(solo.id);
		solo.id = was ? solo.id : "layer-" + clip.id;
		solo.name = was ? solo.name : ui("layer_name", { n: layersOf(doc, this.loop.id).length + 1 });
		addLayer({ id: solo.id, name: solo.name, program: this.program, clip });
		this._solo = solo;
		this.schedule();
		this.flowDraw();
	}
	/** how many layers the loop has now (a check reads it) */
	layerCount() {
		return this.loop ? layersOf(current(), this.loop.id).length : 0;
	}
	flowStopped() {
		const doc = current();
		this._flowFrom = doc ? performance.now() - doc.origin : -Infinity;
		this._passAt = null;
		this.flowDraw();
	}
	/* the strip: the loop's notes on top, each layer a row under it, the playhead going through */
	flowDraw() {
		const s = this.$strip;
		if (!s) return;
		const on = !!this.playing && !!this.loop;
		s.toggleAttribute("playing", on);
		const layers = on ? layersOf(current(), this.loop.id) : [];
		s.querySelector('[name="undo"]').hidden = !layers.length;
		const span = s.querySelector('[name="span"]');
		span.querySelectorAll("b").forEach((b) => b.remove());
		const what = s.querySelector('[name="what"]');
		if (!on) return void (what.textContent = "");
		const beats = Math.round(this.total / transport.stepsPerBeat);
		const bars = beats / (transport.beats || 4);
		const len = Number.isInteger(bars) ? ui(bars === 1 ? "flow_bar" : "flow_bars", { n: bars }) : ui(beats === 1 ? "flow_beat" : "flow_beats", { n: beats });
		what.textContent = layers.length ? `${len} · ${ui(layers.length === 1 ? "flow_layer" : "flow_layers", { n: layers.length })}` : len;
		const rows = [effective(this.loop), ...layers.map((t) => effective(t.clips[0]))].slice(0, 6);
		// as wide as the longest layer; the base loop drawn again in each of its passes, a line between them
		const K = Math.max(1, ...layers.map((t) => t.clips[0].passes || 1));
		this._span = K;
		const L = (this.loop.free?.len || 1) * K;
		const bar = (left, width, top, attr) => {
			const b = document.createElement("b");
			b.style.cssText = `left:${left.toFixed(2)}%;width:${width.toFixed(2)}%;top:${top}px`;
			if (attr) b.setAttribute(attr, "");
			span.append(b);
		};
		const base = this.loop.free?.len || 1;
		for (let k = 1; k < K; k++) bar((k / K) * 100, 0.4, 0, "pass");
		rows.forEach((c, r) => {
			for (let k = 0; k < (r ? 1 : K); k++)
				for (const n of c.free?.notes || []) bar(((n.at + k * base) / L) * 100, Math.max(1, (n.dur / L) * 100), 2 + r * 6, r ? "layer" : "");
		});
		const head = span.querySelector('[name="head"]');
		const tick = () => {
			if (!this.playing || !this.$strip) return;
			const period = this.total * (60000 / transport.bpm / transport.stepsPerBeat) * (this._span || 1);
			const p = this._pass0 == null ? 0 : (((performance.now() - this._pass0) % period) + period) % period;
			head.style.left = `${((p / period) * 100).toFixed(2)}%`;
			requestAnimationFrame(tick);
		};
		if (!this._ticking) ((this._ticking = true), requestAnimationFrame(() => ((this._ticking = false), tick())));
	}
	/* Save as MIDI: the loop and its layers, a track each, named after the scratch; a free loop
	   at its real times on the recording's tempo there, a click loop on its grid */
	saveMidi() {
		const s = this.spec();
		if (!s) return;
		saveMidi(s.name, s);
		this.$said.textContent = ui("midi_saved");
		studio("save-midi");
	}
	/* Save as audio: the same tracks as the MIDI, rendered offline through the same sounds and reverb */
	async saveAudio() {
		const s = this.spec();
		if (!s) return;
		this.$said.textContent = ui("audio_rendering");
		try {
			await saveAudio(s.name, s);
			this.$said.textContent = ui("audio_saved");
			studio("save-audio");
		} catch (e) {
			this.$said.textContent = ui("audio_failed");
		}
	}
	/* what plays, as tracks of ticks (the one list both files are made from) */
	spec() {
		const doc = current();
		const l = this.loop || loopOf(doc);
		if (!doc || !l) return null;
		const pa = document.querySelector("piano-audio");
		const name = recordingName(doc, false);
		// what plays: the edited version when it's chosen, else as played
		const e = effective(l);
		const bpm = e.play === "free" ? tempoAt(doc, l.from, transport).bpm : e.grid.bpm;
		const beats = e.play === "free" ? tempoAt(doc, l.from, transport).beats : e.grid.beats;
		const layers = layersOf(doc, l.id).map((t) => {
			const c = effective(t.clips[0]);
			return { ...t, prog: c !== t.clips[0] ? [[0, c.program]] : t.prog, clips: [c] };
		});
		// each on its real times when free (the notes at their ms), else on the loop's grid
		const free = e.play === "free";
		const of = (clip, nm, program, drums) => ({ name: nm, program, drums, ...(free ? { free: clip.free } : { grid: { steps: e.grid.steps, beats: e.grid.beats, notes: clip.grid.notes } }) });
		const tracks = [
			of(e, ui("midi_loop_track"), e !== l ? e.program : l.program ?? dockSound().program, e !== l ? e.drums : !!l.drums),
			...layers.filter((t) => !t.clips[0].muted).map((t) => of(t.clips[0], t.name, t.prog?.[0]?.[1], t.clips[0].drums)),
		];
		// one pass: a free loop's own length, or its bars
		return exportSpec({ name, bpm, beats, tracks, pass: free ? { ms: e.free.len } : { steps: e.grid.steps * e.grid.bars, grid: e.grid, round: true } });
	}
	/* a Sketchpad link of the loop (on its grid); too long for a link: said, never cut */
	async share() {
		const l = this.loop || loopOf(current());
		if (!l) return;
		const g = effective(l).grid;
		const pa = document.querySelector("piano-audio");
		const of = (notes, program) => tidy({ bpm: Math.round(g.bpm), beats: g.beats, steps: g.steps, bars: g.bars, program, notes });
		// the loop, then each layer on it as its own clip: the Sketchpad plays them together
		const clips = [of(g.notes, effective(l) !== l ? effective(l).program : l.program ?? dockSound().program), ...layersOf(current(), l.id).map((t) => { const c = effective(t.clips[0]); return of(c.grid.notes, c !== t.clips[0] ? c.program : t.prog?.[0]?.[1] ?? 0); })];
		if (!fits(clips)) return void (this.$said.textContent = ui("loop_too_long"));
		const url = new URL(resolve("/tools/sketchpad") + "#" + encode(clips), location.origin).href;
		studio("share");
		try {
			if (navigator.share) await navigator.share({ url, title: this.label(l) });
			else {
				await navigator.clipboard.writeText(url);
				this.$said.textContent = ui("loop_link_copied");
			}
		} catch (e) {
			this.$said.textContent = url;
		}
		this._url = url;
	}
}
