/*
	<jam-band chords='["Am","F","C","G"]' bpm="70" beats="4"></jam-band>

	A small backing band that loops a chord progression: a groovebox you can
	see into. Each part is pattern data (src/lib/music/patterns.js) and is
	shown while it plays: the drums as a step grid you can edit, the bass
	and piano as a piano roll, and the notes written as names, chord
	symbols, staff or MIDI numbers. It lights the current and next chord on
	every piano-layout of the page and listens to what you play, to give
	musical feedback when you stop.

	Attributes:
	  chords      JSON list of chord symbols, one per bar
	  bpm, beats  tempo, beats in a bar (4)
	  feel        "rock" (default) or "swing": picks the band's patterns
	  voice-lead  each chord in the shape nearest the one before
	  drums, bass, piano  pattern ids, to pick other than the feel's
	  notation    names (default) | chord | staff | midi: given in the markup, it pins the
	              band to that view; left out, it follows (and changes) the app-wide setting
	  mute        parts that don't sound, space separated (default "piano": that's you)
	riff        a riff from src/lib/music/riffs.js ("gypsy-woman"): the band plays its clips,
	            bass and organ note for note over its drums, instead of patterns on chords.
	            The lit keys are the next notes of the parts you play (muted), and after a
	            round your notes are drawn in the part's roll beside the band's, unjudged.
	  bars        with riff: which bars to loop, "1 3" or "1-4" (all of them when left out)
	  sketchpad   the Sketchpad's address (default: the site's /tools/sketchpad); "Open in the Sketchpad" opens
	              this band there, every part a track, the part you play muted (?song= or ?jam=)
	Events: jam:end { bars, full, passed } when it stops; passed is a full
	round of the loop with every chord found. notes:show { midi } on start.
	pattern:change { part, pattern } when a drum step is tapped.
	Property: sync, how far the lit step was from the sound, measured each step.
*/

import { hintsOn } from "../store/hints.js";
import { moreMenu } from "./more-menu.js";
import { parseChord as parse } from "../music/chords.js";
import { DRUMS, BASS, PIANO, FEELS, find, bassNotes, pianoNotes, formatRows } from "../music/patterns.js";
import { VIEWS, spell } from "../music/notation.js";
import "./chord-shapes.js";
import { notation, setNotation } from "../store/notation.js";
import { transport } from "../audio/transport.js";
import { ui, pageLang, named } from "../i18n/index.js";
import { riff, pickBars, barOf } from "../music/riffs.js";
import { MAX_BARS } from "../music/clip.js";
import { appendToSketch } from "../favourite.js";
import { NAMES } from "../music/chords.js";
import { whiteSpan } from "./quest-match.js";
import { input } from "../store/input.js";
import { mixin } from "../mixin.js";
import { label, changesOf, parseChord, voiceLead } from "./jam-band-chords.js";
import { STYLE } from "./jam-band-style.js";
import { playing } from "./jam-band-play.js";
import { listening } from "./jam-band-listen.js";

const SKETCH = "ostinato:sketch";
/* a word of the interface, or the data's own name when there's no word for it (Rock, Swing) */
const word = (key, own) => (ui(key) === key ? own : ui(key));

const PARTS = [
	{ id: "drums", name: "Drums", list: DRUMS },
	{ id: "bass", name: "Bass", list: BASS },
	{ id: "piano", name: "Piano", list: PIANO },
];


export default class JamBand extends HTMLElement {
	/* the riff it plays, or null: then it plays patterns on chords */
	get riff() {
		return riff(this.getAttribute("riff"));
	}
	/* a riff's looped bars, shaped like chords so the rest of the band reads them alike */
	riffBars(r) {
		return pickBars(this.getAttribute("bars"), r.clips.piano.bars).map((b) => {
			const piano = barOf(r.clips.piano, b);
			const bass = barOf(r.clips.bass, b);
			const labels = r.chords[b] || [];
			const c = {
				riffBar: b,
				labels,
				symbol: labels.join(" "),
				changes: changesOf(labels, bass),
				pianoNotes: piano,
				bassNotes: bass,
				voicing: [...new Set(piano.map((n) => n.midi))].sort((a, b) => a - b),
				bass: bass[0]?.midi ?? 48,
			};
			// what you're listened for: the notes of the parts you play
			c.names = this.expected(c);
			return c;
		});
	}
	/* what the parts you play (the muted ones) ask of you in a riff bar, as the keyboard names them */
	expected(c) {
		if (!this.muted) return [];
		const notes = [...(this.muted.has("bass") ? c.bassNotes : []), ...(this.muted.has("piano") ? c.pianoNotes : [])];
		return [...new Set(notes.map((n) => NAMES[n.midi % 12]))];
	}
	get chords() {
		const r = this.riff;
		if (r) return this.riffBars(r);
		let chords;
		try {
			chords = JSON.parse(this.getAttribute("chords")).map(parseChord);
		} catch (e) {
			chords = ["Am", "F", "C", "G"].map(parseChord);
		}
		return this.hasAttribute("voice-lead") ? voiceLead(chords) : chords;
	}
	static get observedAttributes() {
		return ["chords", "feel", "voice-lead", "drums", "bass", "piano", "notation", "mute", "riff", "bars"];
	}
	attributeChangedCallback(name, before, after) {
		if (!this.$play || before === after) return;
		if (name === "notation") return this.setView(after);
		if (name === "mute") return this.readMute();
		if (["drums", "bass", "piano"].includes(name)) {
			this.parts = this.readParts();
			return this.renderParts();
		}
		this.stop();
		if (name === "feel") this.feel = after || "rock";
		this.parts = this.readParts();
		this.render();
	}
	get beats() {
		return Number(this.getAttribute("beats")) || 4;
	}
	get stepsPerBar() {
		return this.beats * 4;
	}
	/* how far the lit step was from the sound it shows: ms, over every step lit since play */
	get sync() {
		const d = this._drift || [];
		const abs = d.map(Math.abs);
		return {
			steps: d.length,
			meanMs: d.length ? d.reduce((a, b) => a + b, 0) / d.length : 0,
			maxMs: abs.length ? Math.max(...abs) : 0,
			frameMs: this.frameMs || 1000 / 60,
			late: this._late || 0,
		};
	}

	connectedCallback() {
		if (!document.getElementById("jam-band-style")) {
			const s = document.createElement("style");
			s.id = "jam-band-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		this._defaultBpm = Number(this.getAttribute("bpm")) || (this.riff ? 96 : 70);
		this._appliedDefault = false;
		this._userChangedTempo = false;
		this.bpm = transport.bpm;
		this.feel = this.getAttribute("feel") || this.riff?.feel || "rock";
		this.playing = false;
		this._unTempo = transport.subscribe((s) => {
			// someone else took the clock: stop. Not while starting, when the band takes it over (from a demo still ringing, say)
			if (this.playing && !this._pushing && s.running && s.owner !== "band") this.stop();
			if (s.bpm !== this.bpm) {
				if (!this._pushing && !this.playing) this._userChangedTempo = true;
				this.bpm = s.bpm;
			}
		});
		this.hints = hintsOn();
		this._onHints = (e) => {
			this.hints = e.detail.on;
			if (!this.hints) this.clearHints();
		};
		document.addEventListener("hints:change", this._onHints);
		// no notation given in the markup: it follows the app-wide setting (and changes it)
		this._pinned = this.hasAttribute("notation");
		if (!this._pinned) this.setAttribute("notation", notation());
		this._onNotation = (e) => {
			if (!this._pinned) this.setAttribute("notation", e.detail.notation);
		};
		document.addEventListener("notation:change", this._onNotation);
		this.parts = this.readParts();
		this.readMute();
		// one hand or two follows the screen and what you play on
		this._onFit = () => !this.playing && this.readMute();
		window.addEventListener("resize", this._onFit);
		document.addEventListener("input:change", this._onFit);
		this._onNoteOn = this.onNoteOn.bind(this);
		document.addEventListener("noteon", this._onNoteOn, true);
		this._onNoteOff = this.onNoteOff.bind(this);
		document.addEventListener("noteoff", this._onNoteOff, true);
		this.render();
	}
	disconnectedCallback() {
		document.removeEventListener("noteon", this._onNoteOn, true);
		document.removeEventListener("noteoff", this._onNoteOff, true);
		document.removeEventListener("hints:change", this._onHints);
		document.removeEventListener("notation:change", this._onNotation);
		window.removeEventListener("resize", this._onFit);
		document.removeEventListener("input:change", this._onFit);
		this._unTempo?.();
		this._unTempo = null;
		this.stop();
	}

	/* the patterns: copies, so tapping steps changes this band only */
	readParts() {
		const feel = FEELS[this.feel] || FEELS.rock;
		const drums = find(DRUMS, this.getAttribute("drums") || feel.drums);
		return {
			drums: { ...drums, rows: { ...drums.rows } },
			bass: find(BASS, this.getAttribute("bass") || feel.bass),
			piano: find(PIANO, this.getAttribute("piano") || feel.piano),
		};
	}
	/*
		both hands asked for (mute="bass piano") but they don't fit the keys on screen (a phone held
		upright, no MIDI keyboard): you play one hand, the band the other. The organ is yours unless you
		take the bass (name="hand", one tap). Only your part is listened for.
	*/
	oneHand(asked) {
		if (!this.riff || !asked.has("bass") || !asked.has("piano") || input() === "midi") return false;
		// the dock's white keys on screen (about 48px each), before it has measured itself too
		const keys = Number(document.querySelector("piano-app")?.keys) || Math.max(7, Math.round(innerWidth / 48));
		return this.riffBars(this.riff).some((c) => whiteSpan([...c.bassNotes, ...c.pianoNotes].map((n) => n.midi)) > keys);
	}
	readMute() {
		const asked = new Set((this.getAttribute("mute") ?? "piano").split(/\s+/).filter(Boolean));
		this._oneHand = this.oneHand(asked);
		if (this._oneHand) asked.delete(this._hand === "bass" ? "piano" : "bass");
		// one hand: hand="piano|bass", the part that's yours (band-intro says so)
		this._oneHand ? this.setAttribute("hand", this._hand === "bass" ? "bass" : "piano") : this.removeAttribute("hand");
		this.muted = asked;
		const $hand = this.querySelector('[name="hand"]');
		if ($hand) {
			$hand.hidden = !this._oneHand;
			const part = this.partName(this._hand === "bass" ? "piano" : "bass");
			$hand.textContent = ui("band_take", { part: pageLang() === "de" ? part : part.toLowerCase() });
		}
		this.querySelectorAll("jam-part").forEach((p) => {
			const id = p.getAttribute("name");
			p.toggleAttribute("muted", this.muted.has(id));
			const b = p.querySelector('button[name="mute"]');
			b.setAttribute("aria-pressed", this.muted.has(id));
			b.textContent = ui(this.muted.has(id) ? (id === "piano" || (this.riff && id === "bass") ? "band_you_play" : "band_muted") : "band_sound_on");
			b.setAttribute("aria-label", ui(this.muted.has(id) ? "band_unmute" : "band_mute", { part: this.partName(id) }));
		});
		const $shapes = this.querySelector("chord-shapes");
		if ($shapes) $shapes.shapes = this.shapeList();
		// the Sketchpad link mutes what you play here too
		this.querySelector("jam-riff a")?.setAttribute("href", this.sketchpadHref());
	}
	takeHand(part) {
		this._hand = part;
		this.readMute();
		// playing: listen for your new hand from now on
		this._chords?.forEach((c) => (c.names = this.expected(c)));
	}
	/* the chord a riff bar is spelled by: one with flats when it has one (B♭, not A♯, in D minor) */
	speller(c) {
		if (!c.labels) return c;
		return parse(c.labels.find((l) => /b/.test(l) && parse(l)) || c.labels.find((l) => parse(l)) || "C");
	}
	/*
		what you play, before you press Play: the parts you play (the muted ones), shape by
		shape in the order they come; the bass as one set of notes. <chord-shapes> draws them.
	*/
	shapeList() {
		const chords = this.chords;
		const out = [];
		const names = (midi, c) => midi.map((m) => spell(m, this.speller(c)));
		// both hands (mute="bass piano"): a bass row per bar, tagged with it, so a phone can
		// show just the one bar you're on instead of the whole line at once
		const twoHands = this.muted.has("bass") && this.muted.has("piano");
		if (this.muted.has("bass")) {
			if (twoHands)
				chords.forEach((c, i) => {
					const notes = c.bassNotes ? [...new Set(c.bassNotes.map((n) => n.midi))] : [c.bass];
					out.push({ caption: this.partName("bass"), midi: notes, marks: notes.map((m) => spell(m, this.speller(c))), own: true, bar: i });
				});
			else {
				// bass alone: one row, every note you'll need, in order (it's short already)
				const bass = [];
				for (const c of chords) for (const m of c.bassNotes ? c.bassNotes.map((n) => n.midi) : [c.bass]) if (!bass.includes(m)) bass.push(m);
				const marks = bass.map((m) => spell(m, this.speller(chords.find((c) => (c.bassNotes ? c.bassNotes.some((n) => n.midi === m) : c.bass === m)))));
				out.push({ caption: this.partName("bass"), midi: bass, marks, own: true });
			}
		}
		if (this.muted.has("piano"))
			chords.forEach((c, i) => {
				if (!c.pianoNotes) {
					out.push({ caption: named(c.symbol), midi: c.voicing, marks: names(c.voicing, c), bar: i });
					return;
				}
				for (const step of [...new Set(c.pianoNotes.map((n) => n.step))]) {
					const midi = c.pianoNotes.filter((n) => n.step === step).map((n) => n.midi).sort((a, b) => a - b);
					const label = c.changes.filter((x) => x.step <= step).at(-1)?.label || "";
					out.push({ caption: named(label), midi, marks: names(midi, c), bar: i, step });
				}
			});
		return out;
	}
	get view() {
		return this.getAttribute("notation") || "names";
	}
	/* a part's name: the piano part is the organ when the band plays it on an organ */
	partName(id) {
		const p = this.programs?.[id];
		return id === "piano" && p >= 16 && p <= 23 ? ui("part_organ") : ui("part_" + id);
	}
	/* this band in the Sketchpad, every part a track (drums, bass, piano or organ), the part you play muted:
	   ?song=<riff>&bars=… or ?jam=Am.F.C.G&feel=…, built in until you change it (music/projects.js) */
	sketchpadHref() {
		const r = this.riff;
		const q = new URLSearchParams();
		if (r) {
			q.set("song", r.id);
			if (this.getAttribute("bars")) q.set("bars", this.getAttribute("bars"));
		} else {
			q.set("jam", this.chords.map((c) => c.symbol).join("."));
			q.set("feel", this.feel || "rock");
			if (this.hasAttribute("voice-lead")) q.set("vl", "1");
		}
		if (this.getAttribute("bpm")) q.set("bpm", this.getAttribute("bpm"));
		q.set("mute", [...(this.muted || [])].join(" "));
		return `${this.sketchpad}?${q}`;
	}
	/* the Sketchpad, from this page: the site's root is what comes before /ex/ */
	get sketchpad() {
		return this.getAttribute("sketchpad") || location.pathname.replace(/\/(ex|tools|library|docs)\/.*$/, "").replace(/\/$/, "") + "/tools/sketchpad";
	}

	render() {
		const chords = this.chords;
		const r = this.riff;
		// the band's words in the page's language, even inside an English lesson
		this.lang = pageLang();
		this.innerHTML = `
			<chord-shapes></chord-shapes>
			<jam-chords><jam-chord now>${this.resting(chords)}</jam-chord><jam-chord next></jam-chord><jam-beats>${"<jam-beat></jam-beat>".repeat(this.beats)}</jam-beats></jam-chords>
			<menu>
				<button name="play" shortcut="play">${ui("band_play")}</button>
				<button name="hand" type="button" hidden></button>
			</menu>
			<jam-feedback></jam-feedback>
			<jam-bars role="group" aria-label="${ui("band_bars")}">${chords.map((c, i) => `<button name="bar" value="${i}" aria-label="${ui("band_bar", { n: (c.riffBar ?? i) + 1, chord: label(c) })}">${label(c)}</button>`).join("")}</jam-bars>
			<details name="band"${this.hasAttribute("open") ? " open" : ""}><summary>${ui(r ? "band_parts_riff" : "band_parts")}</summary>
			<jam-riff><a href="${this.sketchpadHref()}">${ui("sketch_open")}</a>${r ? `<button type="button" name="sketch">${ui("band_add_sketch")}</button><output></output>` : ""}</jam-riff>
			<jam-views role="group" aria-label="${ui("band_views")}">${VIEWS.map((v) => `<button name="view" value="${v.id}" aria-pressed="${v.id === this.view}">${word("view_" + v.id, v.name)}</button>`).join("")}</jam-views>
			${PARTS.map(
				(p) => `<jam-part name="${p.id}">
				<header><b>${this.partName(p.id)}</b>
					${r && p.id !== "drums" ? "" : `<select name="${p.id}" aria-label="${ui("band_pattern", { part: this.partName(p.id) })}">${p.list.map((x) => `<option value="${x.id}">${word("pattern_" + x.id, x.name)}</option>`).join("")}</select>`}
					<button name="mute" value="${p.id}"></button>
				</header>
				${p.id === "drums" ? "<step-grid></step-grid>" : `<note-view clef="${p.id === "bass" ? "bass" : "treble"}"></note-view><piano-roll></piano-roll>`}
			</jam-part>`,
			).join("")}
			</details>`;
		this.$now = this.querySelector("jam-chord[now]");
		this.$next = this.querySelector("jam-chord[next]");
		this.$beats = [...this.querySelectorAll("jam-beat")];
		this.$feedback = this.querySelector("jam-feedback");
		this.$play = this.querySelector('[name="play"]');
		this.$bars = [...this.querySelectorAll('button[name="bar"]')];
		this.$grid = this.querySelector("step-grid");
		this.$rolls = { bass: this.querySelector('jam-part[name="bass"] piano-roll'), piano: this.querySelector('jam-part[name="piano"] piano-roll') };
		this.$views = { bass: this.querySelector('jam-part[name="bass"] note-view'), piano: this.querySelector('jam-part[name="piano"] note-view') };
		this.$play.addEventListener("click", () => (this.playing ? this.stop() : this.start()));
		this.querySelector("menu").append(moreMenu());
		this.querySelector("jam-bars").addEventListener("click", (e) => {
			const b = e.target.closest("button");
			if (b && !this.playing) this.showBar(Number(b.value));
		});
		this.querySelector("jam-views").addEventListener("click", (e) => {
			const b = e.target.closest("button");
			if (!b) return;
			// pinned by the page: changes this band only; else the app-wide setting (notation:change tells everyone, this band included)
			this._pinned ? this.setAttribute("notation", b.value) : setNotation(b.value);
		});
		this.querySelectorAll("jam-part select").forEach((s) =>
			s.addEventListener("change", () => {
				this.setAttribute(s.name, s.value);
			}),
		);
		this.querySelectorAll('jam-part button[name="mute"]').forEach((b) =>
			b.addEventListener("click", () => {
				// one hand: a hand part's button takes that hand
				if (this._oneHand && b.value !== "drums") return this.takeHand(b.value);
				this.muted.has(b.value) ? this.muted.delete(b.value) : this.muted.add(b.value);
				this.setAttribute("mute", [...this.muted].join(" "));
			}),
		);
		this.querySelector('[name="hand"]').addEventListener("click", () => this.takeHand(this._hand === "bass" ? "piano" : "bass"));
		this.querySelector('jam-riff button[name="sketch"]')?.addEventListener("click", () => this.addToSketch());
		this.$grid.addEventListener("step:toggle", (e) => {
			this.parts.drums.rows = e.detail.rows;
			// heard at once when stopped; when playing, the loop picks it up as it comes round
			if (!this.playing && e.detail.on) this.audition(e.detail.key);
			this.dispatchEvent(new CustomEvent("pattern:change", { bubbles: true, detail: { part: "drums", pattern: this.parts.drums } }));
		});
		this.readMute();
		this.renderParts();
	}
	/* what the chord line says while stopped: the riff's name, or every chord */
	resting(chords = this._chords || this.chords) {
		const r = this.riff;
		return r ? r.title : chords.map(label).join(" ");
	}
	/* + Sketch: the looped bars of the riff's organ onto the end of your sketch */
	addToSketch() {
		const r = this.riff;
		if (!r) return;
		const notes = this.chords.flatMap((c, i) => c.pianoNotes.map((n) => ({ ...n, step: n.step + i * r.clips.piano.steps })));
		let text = null;
		try {
			text = appendToSketch(localStorage.getItem(SKETCH), notes);
			if (text) localStorage.setItem(SKETCH, text);
		} catch (e) {}
		this.querySelector("jam-riff output").textContent = text ? ui("keep_in_sketch") : ui("sketch_full", { max: MAX_BARS });
	}
	renderParts() {
		this.querySelectorAll("jam-part select").forEach((s) => (s.value = this.parts[s.name].id));
		this.$grid.setAttribute("rows", formatRows(this.parts.drums.rows));
		this.setView(this.view);
		this.showBar(this.bar ?? 0);
	}
	setView(view) {
		this.querySelectorAll('button[name="view"]').forEach((b) => b.setAttribute("aria-pressed", b.value === view));
		this.$grid?.setAttribute("labels", view === "midi" ? "midi" : "names");
		Object.values(this.$rolls || {}).forEach((r) => r.setAttribute("view", view === "staff" ? "names" : view));
		Object.values(this.$views || {}).forEach((v) => v.setAttribute("view", view));
	}
	/* the bass and piano lanes show one bar: the one playing, or the one picked */
	barNotes(i) {
		const chords = (this._chords ||= this.chords);
		const chord = chords[i % chords.length];
		const next = chords[(i + 1) % chords.length];
		if (chord.riffBar != null) {
			const at = (notes, level) => notes.map((n) => ({ step: n.step, len: n.len, midi: n.midi, level: ((n.vel ?? 100) / 100) * level }));
			return { chord, next, bass: at(chord.bassNotes, 0.75), piano: at(chord.pianoNotes, 0.4) };
		}
		return { chord, next, bass: bassNotes(this.parts.bass, chord, next), piano: pianoNotes(this.parts.piano, chord, next) };
	}
	showBar(i) {
		this._chords = this.chords;
		i = i % this._chords.length;
		this.bar = i;
		const { chord, bass, piano } = this.barNotes(i);
		// a phone's chord-shapes follows: just this bar's shape(s) (its first, when a riff bar has
		// more than one, the way the bars button does; playing picks up the one really sounding)
		const firstStep = chord.pianoNotes?.length ? Math.min(...chord.pianoNotes.map((p) => p.step)) : null;
		this.querySelector("chord-shapes")?.setAttribute("current", firstStep == null ? String(i) : `${i}:${firstStep}`);
		this.$bars.forEach((b, j) => b.toggleAttribute("now", j === i));
		const yours = this.yoursIn(i, { bass, piano });
		// a riff bar is spelled by its chord with flats when it has one (B♭, not A♯, in D minor)
		const symbol = chord.labels ? this.speller(chord)?.symbol || "" : chord.symbol;
		for (const [part, notes] of Object.entries({ bass, piano })) {
			const json = JSON.stringify(notes.map(({ step, len, midi, level }) => ({ step, len, midi, level })));
			this.$rolls[part].setAttribute("chord", symbol);
			this.$rolls[part].setAttribute("notes", yours[part].length ? JSON.stringify([...JSON.parse(json), ...yours[part]]) : json);
			this.$views[part].setAttribute("chord", symbol);
			this.$views[part].setAttribute("notes", json);
		}
	}
	/*
		your notes in loop bar i, the last time it came round, split between the rolls of the
		parts you played: low notes to the bass when you played both. Marked "you", drawn as
		played (to the nearest step), with no word on whether they were right.
	*/
	yoursIn(i, { bass }) {
		const out = { bass: [], piano: [] };
		const notes = this.yours?.get(i) || [];
		const both = this.muted.has("bass") && this.muted.has("piano");
		const top = Math.max(0, ...bass.map((n) => n.midi));
		for (const n of notes) {
			const part = both ? (n.midi <= top ? "bass" : "piano") : this.muted.has("bass") ? "bass" : "piano";
			out[part].push({ ...n, mark: "you" });
		}
		return out;
	}
	showStep(step) {
		const s = step < 0 ? "-1" : String(step);
		this.$grid.setAttribute("step", s);
		this.$rolls.bass.setAttribute("step", s);
		this.$rolls.piano.setAttribute("step", s);
	}

}

mixin(JamBand, playing, listening);
