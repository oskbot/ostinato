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
	Events: jam:end { bars, full, passed } when it stops; passed is a full
	round of the loop with every chord found. notes:show { midi } on start.
	pattern:change { part, pattern } when a drum step is tapped.
	Property: sync, how far the lit step was from the sound, measured each step.
*/

import { hintsOn } from "../store/hints.js";
import { moreMenu } from "./more-menu.js";
import { parseChord as parse } from "../music/chords.js";
import { DRUMS, BASS, PIANO, FEELS, find, hitsAt, swungStep, bassNotes, pianoNotes, formatRows } from "../music/patterns.js";
import { VIEWS, describe } from "../music/notation.js";
import { notation, setNotation } from "../store/notation.js";
import { engine } from "../band/sounds.js";
import { ui, pageLang, named } from "../i18n/index.js";
/* a word of the interface, or the data's own name when there's no word for it (Rock, Swing) */
const word = (key, own) => (ui(key) === key ? own : ui(key));

// Chord symbol -> { label, names, voicing (right hand, from E3 up), bass (octave 2) }
const parseChord = (symbol) => {
	const c = parse(symbol);
	if (!c) throw new Error(`jam-band: unknown chord "${symbol}"`);
	return { ...c, names: c.sharps };
};

// voice-lead: each chord takes the inversion nearest the one before,
// so the hand barely moves (root position for the first chord)
const inversions = (v) => v.map((_, i) => [...v.slice(i), ...v.slice(0, i).map((m) => m + 12)]);
const voiceLead = (chords) => {
	let prev = null;
	return chords.map((c) => {
		if (prev) {
			const options = inversions(c.voicing).flatMap((v) => [v, v.map((m) => m - 12)]).filter((v) => v[0] >= 50 && v.at(-1) <= 79);
			const cost = (v) => v.reduce((sum, m, i) => sum + Math.abs(m - (prev[i] ?? prev.at(-1))), 0);
			c = { ...c, voicing: options.sort((a, b) => cost(a) - cost(b))[0] || c.voicing };
		}
		prev = c.voicing;
		return c;
	});
};

const PARTS = [
	{ id: "drums", name: "Drums", list: DRUMS },
	{ id: "bass", name: "Bass", list: BASS },
	{ id: "piano", name: "Piano", list: PIANO },
];

const STYLE = `
jam-band { display: block; margin: 1.5rem 0; padding: 0.8rem 0.7rem; border-radius: var(--radius, 0.6rem); background: var(--color-surface, white); box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08); }
jam-band jam-chords { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.2rem 1rem; min-height: 3.5rem; padding: 0.2rem 0; background: var(--color-surface, white); }
jam-band[playing] jam-chords { position: sticky; top: 0; z-index: 4; box-shadow: 0 -0.7rem 0 var(--color-surface, white); /* covers the scroller's own padding above it */ }
jam-band jam-chord[now] { font-size: 2.6rem; font-weight: 700; line-height: 1.1; }
jam-band jam-chord[next] { font-size: 1.3rem; opacity: 0.5; }
jam-band jam-beats { display: flex; gap: 0.5rem; margin-left: auto; align-self: center; }
jam-band jam-beat { display: inline-block; width: 1rem; height: 1rem; border-radius: 50%; border: 2px solid currentColor; opacity: 0.3; }
jam-band jam-beat[on] { background: var(--color-hint-deep, orange); border-color: var(--color-hint-deep, orange); opacity: 1; }
jam-band menu { display: flex; flex-wrap: wrap; gap: 0.6rem 1.2rem; align-items: center; padding: 0; margin: 0.4rem 0 0; }
jam-band menu button[name="play"] { flex: 1 1 100%; font-size: 1.15rem; font-weight: 600; padding: 0.75rem 1rem; border: 0; border-radius: var(--radius, 0.6rem); background: var(--color-accent, teal); color: var(--color-on-accent, white); }
jam-band[playing] menu button[name="play"] { background: var(--color-text, black); color: var(--color-bg, white); }
jam-band menu label { display: flex; align-items: center; gap: 0.4rem; font-size: 0.9rem; }
jam-band menu input[name="tempo"] { width: 7rem; }
jam-band jam-feedback { display: block; margin-top: 0.8rem; font-style: italic; }
jam-band jam-feedback:empty { display: none; }
jam-band jam-bars, jam-band jam-views { display: flex; flex-wrap: wrap; gap: 0.3rem; margin: 0.9rem 0 0.2rem; }
jam-band jam-views { margin-top: 0.4rem; }
jam-band jam-bars button, jam-band jam-views button { flex: 1 1 0; min-width: 0; min-height: 2.4rem; padding: 0.2rem 0.2rem; border: 0; border-radius: 0.4rem; background: var(--color-bg-2, #eee); font: inherit; font-weight: 600; color: inherit; }
jam-band jam-views button { font-size: 0.85rem; }
jam-band jam-bars button[now] { background: var(--color-hint, gold); }
jam-band jam-views button[aria-pressed="true"] { background: var(--color-text, black); color: var(--color-bg, white); }
jam-band details[name="band"] { margin-top: 0.6rem; border-top: 1px solid var(--color-bg-2, #eee); }
jam-band details[name="band"] > summary { display: flex; align-items: center; min-height: 2.75rem; font-weight: 600; cursor: pointer; }
jam-band details[name="band"] > summary::after { content: "▾"; margin-left: auto; transition: transform 0.15s; }
jam-band details[name="band"][open] > summary::after { transform: rotate(180deg); }
jam-band jam-part { display: block; margin-top: 0.9rem; }
jam-band jam-part header { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem 0.5rem; margin-bottom: 0.35rem; }
jam-band jam-part header b { font-size: 1rem; margin-right: auto; }
jam-band jam-part select { max-width: 9.5rem; min-height: 2.2rem; font: inherit; font-size: 0.85rem; }
jam-band jam-part button[name="mute"] { min-height: 2.2rem; min-width: 4.8rem; padding: 0 0.5rem; border: 0; border-radius: 0.4rem; background: var(--color-accent, teal); color: var(--color-on-accent, white); font: inherit; font-size: 0.85rem; }
jam-band jam-part button[name="mute"][aria-pressed="true"] { background: var(--color-bg-2, #eee); color: inherit; }
jam-band jam-part[muted] piano-roll { opacity: 0.75; }
jam-band jam-part note-view { margin-bottom: 0.35rem; font-size: 1.05rem; }
jam-band jam-part note-view svg { max-width: 24rem; }
`;

export default class JamBand extends HTMLElement {
	get chords() {
		let chords;
		try {
			chords = JSON.parse(this.getAttribute("chords")).map(parseChord);
		} catch (e) {
			chords = ["Am", "F", "C", "G"].map(parseChord);
		}
		return this.hasAttribute("voice-lead") ? voiceLead(chords) : chords;
	}
	static get observedAttributes() {
		return ["chords", "feel", "voice-lead", "drums", "bass", "piano", "notation", "mute"];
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
		this.bpm = Number(this.getAttribute("bpm")) || 70;
		this.feel = this.getAttribute("feel") || "rock";
		this.playing = false;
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
		this._onNoteOn = this.onNoteOn.bind(this);
		document.addEventListener("noteon", this._onNoteOn, true);
		this.render();
	}
	disconnectedCallback() {
		document.removeEventListener("noteon", this._onNoteOn, true);
		document.removeEventListener("hints:change", this._onHints);
		document.removeEventListener("notation:change", this._onNotation);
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
	readMute() {
		this.muted = new Set((this.getAttribute("mute") ?? "piano").split(/\s+/).filter(Boolean));
		this.querySelectorAll("jam-part").forEach((p) => {
			const id = p.getAttribute("name");
			p.toggleAttribute("muted", this.muted.has(id));
			const b = p.querySelector('button[name="mute"]');
			b.setAttribute("aria-pressed", this.muted.has(id));
			b.textContent = ui(this.muted.has(id) ? (id === "piano" ? "band_you_play" : "band_muted") : "band_sound_on");
			b.setAttribute("aria-label", ui(this.muted.has(id) ? "band_unmute" : "band_mute", { part: ui("part_" + id) }));
		});
	}
	get view() {
		return this.getAttribute("notation") || "names";
	}

	render() {
		const chords = this.chords;
		// the band's words in the page's language, even inside an English lesson
		this.lang = pageLang();
		this.innerHTML = `
			<jam-chords><jam-chord now>${chords.map((c) => named(c.symbol)).join(" ")}</jam-chord><jam-chord next></jam-chord><jam-beats>${"<jam-beat></jam-beat>".repeat(this.beats)}</jam-beats></jam-chords>
			<menu>
				<button name="play" accesskey="p">${ui("band_play")}</button>
				<label>${ui("band_tempo")} <input name="tempo" type="range" min="50" max="130" value="${this.bpm}"> <output name="bpm">${this.bpm}</output></label>
			</menu>
			<jam-feedback></jam-feedback>
			<jam-bars role="group" aria-label="${ui("band_bars")}">${chords.map((c, i) => `<button name="bar" value="${i}" aria-label="${ui("band_bar", { n: i + 1, chord: named(c.symbol) })}">${named(c.symbol)}</button>`).join("")}</jam-bars>
			<details name="band"${this.hasAttribute("open") ? " open" : ""}><summary>${ui("band_parts")}</summary>
			<jam-views role="group" aria-label="${ui("band_views")}">${VIEWS.map((v) => `<button name="view" value="${v.id}" aria-pressed="${v.id === this.view}">${word("view_" + v.id, v.name)}</button>`).join("")}</jam-views>
			${PARTS.map(
				(p) => `<jam-part name="${p.id}">
				<header><b>${ui("part_" + p.id)}</b>
					<select name="${p.id}" aria-label="${ui("band_pattern", { part: ui("part_" + p.id) })}">${p.list.map((x) => `<option value="${x.id}">${word("pattern_" + x.id, x.name)}</option>`).join("")}</select>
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
		this.$tempo = this.querySelector('[name="tempo"]');
		this.$bars = [...this.querySelectorAll('button[name="bar"]')];
		this.$grid = this.querySelector("step-grid");
		this.$rolls = { bass: this.querySelector('jam-part[name="bass"] piano-roll'), piano: this.querySelector('jam-part[name="piano"] piano-roll') };
		this.$views = { bass: this.querySelector('jam-part[name="bass"] note-view'), piano: this.querySelector('jam-part[name="piano"] note-view') };
		this.$play.addEventListener("click", () => (this.playing ? this.stop() : this.start()));
		this.$tempo.addEventListener("input", (e) => {
			this.bpm = Number(e.target.value);
			this.setAttribute("bpm", this.bpm);
			this.querySelector('[name="bpm"]').value = this.bpm;
		});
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
				this.muted.has(b.value) ? this.muted.delete(b.value) : this.muted.add(b.value);
				this.setAttribute("mute", [...this.muted].join(" "));
			}),
		);
		this.$grid.addEventListener("step:toggle", (e) => {
			this.parts.drums.rows = e.detail.rows;
			// heard at once when stopped; when playing, the loop picks it up as it comes round
			if (!this.playing && e.detail.on) this.audition(e.detail.key);
			this.dispatchEvent(new CustomEvent("pattern:change", { bubbles: true, detail: { part: "drums", pattern: this.parts.drums } }));
		});
		this.readMute();
		this.renderParts();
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
		return { chord, next, bass: bassNotes(this.parts.bass, chord, next), piano: pianoNotes(this.parts.piano, chord, next) };
	}
	showBar(i) {
		this._chords = this.chords;
		i = i % this._chords.length;
		this.bar = i;
		const { chord, bass, piano } = this.barNotes(i);
		this.$bars.forEach((b, j) => b.toggleAttribute("now", j === i));
		for (const [part, notes] of Object.entries({ bass, piano })) {
			const json = JSON.stringify(notes.map(({ step, len, midi, level }) => ({ step, len, midi, level })));
			this.$rolls[part].setAttribute("chord", chord.symbol);
			this.$rolls[part].setAttribute("notes", json);
			this.$views[part].setAttribute("chord", chord.symbol);
			this.$views[part].setAttribute("notes", json);
		}
	}
	showStep(step) {
		const s = step < 0 ? "-1" : String(step);
		this.$grid.setAttribute("step", s);
		this.$rolls.bass.setAttribute("step", s);
		this.$rolls.piano.setAttribute("step", s);
	}

	/* audio */
	/*
		the band plays through the page's <piano-audio> when there is one: the same
		context, clock, volume, limiter and reverb as the keys you play. Else its own.
	*/
	audio() {
		const pa = document.querySelector("piano-audio");
		const ctx = pa?.audioContext || (this.ownCtx ||= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }));
		if (ctx !== this.ctx) {
			this.ctx = ctx;
			this.out = ctx.createGain();
			if (pa?.mainGainNode) {
				this.out.connect(pa.mainGainNode);
				const send = ctx.createGain();
				send.gain.value = 0.15;
				if (pa.reverb) this.out.connect(send).connect(pa.reverb);
			} else {
				const master = ctx.createGain();
				master.gain.value = 0.3;
				const limiter = ctx.createDynamicsCompressor();
				this.out.connect(master).connect(limiter).connect(ctx.destination);
			}
			this.sound = engine(ctx, this.out);
		}
		ctx.resume();
		this.out.gain.cancelScheduledValues(ctx.currentTime);
		this.out.gain.setValueAtTime(1, ctx.currentTime);
		return ctx;
	}
	get programs() {
		return (FEELS[this.feel] || FEELS.rock).programs;
	}
	audition(key) {
		const ctx = this.audio();
		this.sound.drum(key, ctx.currentTime + 0.01, 0.8);
	}
	start() {
		// make sure the right hand's keys are on screen
		this.dispatchEvent(new CustomEvent("notes:show", { bubbles: true, detail: { midi: this.chords.flatMap((c) => c.voicing) } }));
		const ctx = this.audio();
		this._chords = this.chords;
		this.playing = true;
		this.countSteps = this.stepsPerBar; // count-in: one bar
		this.step = -this.countSteps;
		this.t0 = ctx.currentTime + 0.1;
		this.cues = [];
		this._drift = [];
		this._late = 0;
		this.slots = []; // by bar: { chord, onset (perf ms), heard: Set, firstMs }
		this.startPerf = null;
		this.$feedback.innerText = "";
		this.$play.innerText = ui("band_stop");
		this.$tempo.disabled = true;
		this.toggleAttribute("playing", true);
		this.timer = setInterval(() => this.schedule(), 25);
		this.schedule();
		const frame = (ts) => {
			if (!this.playing) return;
			this.frame(ts);
			this.raf = requestAnimationFrame(frame);
		};
		this.raf = requestAnimationFrame(frame);
	}
	stop() {
		if (!this.playing) return;
		this.playing = false;
		clearInterval(this.timer);
		cancelAnimationFrame(this.raf);
		this.cues = [];
		this.out?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
		this.$play.innerText = ui("band_play");
		this.$tempo.disabled = false;
		this.toggleAttribute("playing", false);
		this.$beats.forEach((b) => b.removeAttribute("on"));
		this.showStep(-1);
		this.clearHints();
		this.$now.innerText = this._chords.map((c) => named(c.symbol)).join(" ");
		this.$next.innerText = "";
		this.$feedback.innerText = this.feedback();
		// tell the page how it went: a full round of the loop with every chord found is a pass
		const r = this.result || {};
		this.dispatchEvent(new CustomEvent("jam:end", { bubbles: true, detail: r }));
	}
	/* audio time of a step (0 = the first downbeat after the count-in), swung as the drums say */
	timeOf(n) {
		const S = this.stepsPerBar;
		const stepSec = 60 / this.bpm / 4;
		const inBar = ((n % S) + S) % S;
		return this.t0 + (n + this.countSteps - inBar + swungStep(inBar, this.parts.drums.swing)) * stepSec;
	}
	schedule() {
		while (this.timeOf(this.step) < this.ctx.currentTime + 0.12) {
			this.playStep(this.step, this.timeOf(this.step));
			this.step++;
		}
	}
	/* what's heard at a moment of performance.now(), on the audio clock */
	audibleAt(perfMs) {
		const ts = this.ctx.getOutputTimestamp?.();
		if (ts && ts.performanceTime > 0) return ts.contextTime + (perfMs - ts.performanceTime) / 1000;
		return this.ctx.currentTime - (this.ctx.outputLatency || this.ctx.baseLatency || 0) + (perfMs - performance.now()) / 1000;
	}
	/*
		every frame: what will be heard when this frame reaches the screen (one frame
		after it starts), and every cue due by then, give or take half a frame
	*/
	frame(ts) {
		if (this._lastTs) {
			const dt = ts - this._lastTs;
			if (dt > 4 && dt < 50) this.frameMs = this.frameMs ? this.frameMs * 0.9 + dt * 0.1 : dt;
		}
		this._lastTs = ts;
		const f = this.frameMs || 1000 / 60;
		const heard = this.audibleAt(ts + f);
		while (this.cues.length && this.cues[0].t <= heard + f / 2000) {
			const cue = this.cues.shift();
			cue.fn();
			if (cue.step) {
				const drift = (heard - cue.t) * 1000;
				if (Math.abs(drift) > 100) this._late++;
				else (this._drift.push(drift), this._drift.length > 2000 && this._drift.shift());
			}
		}
	}
	cue(t, fn, step = false) {
		this.cues.push({ t, fn, step });
	}
	playStep(n, t) {
		const S = this.stepsPerBar;
		const ctx = this.ctx, sound = this.sound;
		const chords = this._chords;
		const perfAt = performance.now() + (t - ctx.currentTime) * 1000;
		if (n < 0) {
			// count-in: sticks on every beat
			const inBar = n + this.countSteps;
			if (inBar % 4) return;
			const beat = inBar / 4;
			sound.drum(37, t, 0.9);
			this.cue(t, () => {
				this.showBeat(beat);
				this.$now.innerText = `${beat + 1}…`;
				this.$next.innerText = ui("band_then", { chord: named(chords[0].symbol) });
				if (beat === 0) this.showBar(0);
				if (beat === this.beats - 1) this.showHints(null, chords[0]);
			});
			return;
		}
		const bar = Math.floor(n / S);
		const inBar = n % S;
		const { chord, next, bass, piano } = this.barNotes(bar);
		const stepSec = 60 / this.bpm / 4;
		const programs = this.programs;
		if (!this.muted.has("drums")) for (const h of hitsAt(this.parts.drums.rows, inBar)) sound.drum(h.key, t, h.level);
		if (!this.muted.has("bass")) for (const b of bass) if (b.step === inBar) sound.note(programs.bass, b.midi, t, b.len * stepSec * 0.92, b.level);
		if (!this.muted.has("piano")) for (const p of piano) if (p.step === inBar) sound.note(programs.piano, p.midi, t, p.len * stepSec * 0.95, p.level);
		if (n === 0) this.startPerf = perfAt;
		this.cue(
			t,
			() => {
				if (inBar === 0) {
					this.showBar(bar);
					this.$now.innerText = named(chord.symbol);
					this.$now.getAnimations?.().forEach((a) => (a.cancel(), a.play()));
					this.$next.innerText = ui("band_next", { chord: named(next.symbol) });
					this.showHints(chord, null);
				}
				this.showStep(inBar);
				if (inBar % 4 === 0) this.showBeat(inBar / 4);
				if (inBar === S - 4) this.showHints(chord, next);
			},
			true,
		);
	}

	/* keys */
	showBeat(beat) {
		this.$beats.forEach((b, i) => (i === beat ? b.setAttribute("on", "") : b.removeAttribute("on")));
	}
	clearHints() {
		document.querySelectorAll("piano-note[jam-hint]").forEach((n) => n.removeAttribute("jam-hint"));
	}
	showHints(now, next) {
		this.clearHints();
		if (!this.hints) return;
		const mark = (midi, kind) => document.querySelectorAll(`piano-note[midi="${midi}"]`).forEach((n) => n.setAttribute("jam-hint", kind));
		if (next) next.voicing.forEach((m) => mark(m, "next"));
		if (now) {
			// bass root in octave 2, and 3 when the keyboard starts higher
			[now.bass, now.bass + 12].filter((m) => !now.voicing.includes(m)).forEach((m) => mark(m, "bass"));
			now.voicing.forEach((m) => mark(m, "now"));
		}
	}

	/* listening */
	onNoteOn(ev) {
		const note = ev.detail || {};
		if (note.demo || !this.playing || this.startPerf == null || !note.name) return;
		const now = performance.now();
		const beatMs = 60000 / this.bpm;
		const barMs = beatMs * this.beats;
		// a note up to a third of a beat before a downbeat counts for that chord
		const bar = Math.floor((now - this.startPerf + beatMs / 3) / barMs);
		if (bar < 0) return;
		const chords = this._chords;
		this.slots[bar] ||= { chord: chords[bar % chords.length], onset: this.startPerf + bar * barMs, heard: new Set(), firstMs: null };
		this.take(this.slots[bar], note.name, now);
	}
	take(slot, name, at) {
		if (!slot.chord.names.includes(name)) return (slot.wrong = (slot.wrong || 0) + 1);
		slot.heard.add(name);
		if (slot.firstMs === null) slot.firstMs = at - slot.onset;
	}
	feedback() {
		// every full bar the band played counts, played along or not
		const bars = this.startPerf == null ? 0 : Math.floor((performance.now() - this.startPerf) / ((60000 / this.bpm) * this.beats));
		const chords = this._chords;
		const slots = Array.from({ length: bars }, (_, i) => this.slots[i] || { chord: chords[i % chords.length], heard: new Set(), firstMs: null });
		const played = slots.filter((s) => s.heard.size);
		this.result = { bars: slots.length, full: 0, passed: false };
		if (!slots.length) return "";
		if (!played.length) return ui("band_alone");
		const lines = [];
		const full = slots.filter((s) => s.heard.size === s.chord.names.length).length;
		this.result = { bars: slots.length, full, passed: full === slots.length && slots.length >= chords.length };
		if (full === slots.length) lines.push(ui("band_every_chord"));
		else {
			const misses = {};
			slots.filter((s) => s.heard.size < s.chord.names.length).forEach((s) => (misses[named(s.chord.symbol)] = (misses[named(s.chord.symbol)] || 0) + 1));
			const worst = Object.entries(misses).sort((a, b) => b[1] - a[1])[0][0];
			lines.push(full ? ui("band_slipping", { chord: worst }) : ui("band_forming"));
		}
		const times = played.map((s) => s.firstMs).filter((x) => x !== null);
		const avg = times.reduce((a, b) => a + b, 0) / (times.length || 1);
		const beatMs = 60000 / this.bpm;
		if (avg > beatMs * 0.35) lines.push(ui("band_late"));
		else if (avg < -beatMs * 0.1) lines.push(ui("band_rushing"));
		else if (full) lines.push(ui("band_steady"));
		return lines.join(" ");
	}
}
