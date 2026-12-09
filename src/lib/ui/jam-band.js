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
import { DRUMS, BASS, PIANO, FEELS, find, hitsAt, bassNotes, pianoNotes, formatRows } from "../music/patterns.js";
import { VIEWS, describe, spell } from "../music/notation.js";
import "./chord-shapes.js";
import { notation, setNotation } from "../store/notation.js";
import { engine } from "../band/sounds.js";
import { transport } from "../audio/transport.js";
import { ui, pageLang, named } from "../i18n/index.js";
import { riff, pickBars, barOf } from "../music/riffs.js";
import { encode, MAX_BARS } from "../music/clip.js";
import { appendToSketch } from "../favourite.js";
import { NAMES } from "../music/chords.js";
import { judge } from "./jam-judge.js";
import { whiteSpan } from "./quest-match.js";
import { input } from "../store/input.js";
const SKETCH = "ostinato:sketch";
/* a bar's chords as shown: "Am7 B♭maj7" */
const label = (c) => (c.labels ? c.labels.map((l) => named(l)).join(" ") : named(c.symbol));
/* the steps where a riff bar's chords change: wherever the bass moves to a new note */
const changesOf = (labels, bass) => {
	const out = [{ step: 0, label: labels[0] || "" }];
	let prev = bass[0]?.midi;
	for (const n of bass) {
		if (n.midi !== prev && out.length < labels.length) out.push({ step: n.step, label: labels[out.length] });
		prev = n.midi;
	}
	return out;
};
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
jam-band { display: block; margin: 1rem 0 1.5rem; padding: 0.8rem 0.7rem; border-radius: var(--radius, 0.6rem); background: var(--color-surface, white); box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08); }
band-intro + jam-band { margin-top: 0.6rem; }
jam-band jam-chords { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.2rem 1rem; min-height: 3.5rem; padding: 0.2rem 0; background: var(--color-surface, white); }
jam-band[playing] jam-chords { position: sticky; top: 0; z-index: 4; box-shadow: 0 -0.7rem 0 var(--color-surface, white); /* covers the scroller's own padding above it */ }
/* a phone: the bars below (jam-bars) already name every chord and light the one
   now sounding (aria-label says it too), so this big repeat of the same name goes */
@container band (width < 50rem) {
	jam-band jam-chords { display: none; }
}
jam-band jam-chord[now] { font-size: 2.6rem; font-weight: 700; line-height: 1.1; }
jam-band jam-chord[next] { font-size: 1.3rem; opacity: 0.5; }
jam-band jam-beats { display: flex; gap: 0.5rem; margin-left: auto; align-self: center; }
jam-band jam-beat { display: inline-block; width: 1rem; height: 1rem; border-radius: 50%; border: 2px solid currentColor; opacity: 0.3; }
jam-band jam-beat[on] { background: var(--color-hint-deep, orange); border-color: var(--color-hint-deep, orange); opacity: 1; }
jam-band menu { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; padding: 0; margin: 0.4rem 0 0; }
jam-band menu button[name="play"] { flex: 1 1 auto; font-size: 1.15rem; font-weight: 600; padding: 0.75rem 1rem; border: 0; border-radius: var(--radius, 0.6rem); background: var(--color-accent, teal); color: var(--color-on-accent, white); }
jam-band[playing] menu button[name="play"] { background: var(--color-text, black); color: var(--color-bg, white); }
/* Play's own label, next to the ⋯ menu, in the narrowest band: one line, not two */
@container band (width < 50rem) {
	jam-band menu button[name="play"] { font-size: 1rem; padding: 0.6rem 0.8rem; }
}
jam-band jam-feedback { display: block; margin-top: 0.8rem; font-style: italic; }
jam-band jam-feedback:empty { display: none; }
jam-band jam-bars, jam-band jam-views { display: flex; flex-wrap: wrap; gap: 0.3rem; margin: 0.9rem 0 0.2rem; }
jam-band jam-views { margin-top: 0.4rem; }
jam-band jam-bars button, jam-band jam-views button { flex: 1 1 0; min-width: 0; min-height: 2.4rem; padding: 0.2rem 0.2rem; border: 0; border-radius: 0.4rem; background: var(--color-bg-2, #eee); font: inherit; font-weight: 600; color: inherit; }
jam-band jam-views button { font-size: 0.85rem; }
/* a riff's bars hold two or three chords each: whole names, smaller, never broken mid-word */
jam-band[riff] jam-bars button { font-size: 0.8rem; word-break: keep-all; overflow-wrap: normal; line-height: 1.25; }
jam-band jam-bars button[now] { background: var(--color-hint, gold); }
jam-band jam-views button[aria-pressed="true"] { background: var(--color-text, black); color: var(--color-bg, white); }
jam-band details[name="band"] { margin-top: 0.6rem; border-top: 1px solid var(--color-bg-2, #eee); }
jam-band details[name="band"] > summary { display: flex; align-items: center; min-height: 2.75rem; font-weight: 600; cursor: pointer; }
jam-band details[name="band"] > summary::after { content: "▾"; margin-left: auto; transition: transform 0.15s; }
jam-band details[name="band"][open] > summary::after { transform: rotate(180deg); }
jam-band jam-riff { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem 1rem; margin: 0.3rem 0 0.6rem; }
jam-band jam-riff a, jam-band jam-riff button { display: inline-flex; align-items: center; min-height: 2.75rem; }
jam-band menu button[name="hand"] { min-height: 2.75rem; padding: 0 0.8rem; border: 1px solid var(--color-border, #0003); border-radius: 0.4rem; background: none; color: inherit; font: inherit; }
jam-band jam-riff button { padding: 0 0.8rem; border: 1px solid var(--color-border, #0003); border-radius: 0.4rem; background: none; color: inherit; font: inherit; }
jam-band jam-riff output { flex: 1 1 100%; font-size: 0.85rem; }
jam-band jam-riff output:empty { display: none; }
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
		const r = this.riff;
		if (r) return { bass: r.clips.bass.program, piano: r.clips.piano.program };
		return (FEELS[this.feel] || FEELS.rock).programs;
	}
	audition(key) {
		const ctx = this.audio();
		this.sound.drum(key, ctx.currentTime + 0.01, 0.8);
	}
	start() {
		// make sure the right hand's keys are on screen
		const chords = this.chords;
		const show = this.riff
			? chords.flatMap((c) => [...(this.muted.has("piano") || !this.muted.has("bass") ? c.voicing : []), ...(this.muted.has("bass") ? c.bassNotes.map((n) => n.midi) : [])])
			: chords.flatMap((c) => c.voicing);
		this.dispatchEvent(new CustomEvent("notes:show", { bubbles: true, detail: { midi: show } }));
		this.audio();
		this._chords = chords;
		this.played = [];
		this.yours = null;
		this.playing = true;
		this.countSteps = this.stepsPerBar; // count-in: one bar
		this.cues = [];
		this._drift = [];
		this._late = 0;
		this.slots = []; // by bar: { chord, onset (perf ms), heard: Set, firstMs }
		this.startPerf = null;
		this.$feedback.innerText = "";
		this.$play.innerText = ui("band_stop");
		this.toggleAttribute("playing", true);
		this._pushing = true;
		if (this._defaultBpm && !this._appliedDefault && !this._userChangedTempo) {
			transport.setBpm(this._defaultBpm);
			this._appliedDefault = true;
		}
		this.bpm = transport.bpm;
		transport.setBeats(this.beats);
		transport.setStepsPerBeat(4);
		transport.setSwing(this.parts.drums.swing ?? 0.5);
		this._pushing = false;
		this._unStep = transport.onStep((n, t, _dur, info) => this.playStep(n, t, info));
		transport.start({ owner: "band", countIn: this.beats, lead: 0.1, countInClick: false });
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
		this._unStep?.();
		this._unStep = null;
		transport.stop("band");
		cancelAnimationFrame(this.raf);
		this.cues = [];
		this.out?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
		this.$play.innerText = ui("band_play");
		this.toggleAttribute("playing", false);
		this.$beats.forEach((b) => b.removeAttribute("on"));
		this.showStep(-1);
		this.clearHints();
		this.$now.innerText = this.resting();
		this.$next.innerText = "";
		this.$feedback.innerText = this.feedback();
		if (this.riff) this.trace();
		// tell the page how it went: a full round of the loop with every chord found is a pass
		const r = this.result || {};
		this.dispatchEvent(new CustomEvent("jam:end", { bubbles: true, detail: r }));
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
		const heard = transport.audibleAt(ts + f);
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
	playStep(n, t, info) {
		const S = this.stepsPerBar;
		const sound = this.sound;
		const chords = this._chords;
		const perfAt = transport.perfOf(t);
		if (n < 0) {
			// count-in: sticks on every beat
			const inBar = n + this.countSteps;
			if (inBar % 4) return;
			const beat = inBar / 4;
			sound.drum(37, t, 0.9);
			this.cue(t, () => {
				this.showBeat(beat);
				this.$now.innerText = `${beat + 1}…`;
				this.$next.innerText = ui("band_then", { chord: chords[0].changes ? named(chords[0].changes[0].label) : label(chords[0]) });
				if (beat === 0) this.showBar(0);
				if (beat === this.beats - 1) chords[0].riffBar != null ? this.riffHints(0, -1) : this.showHints(null, chords[0]);
			});
			return;
		}
		const bar = Math.floor(n / S);
		const inBar = n % S;
		const { chord, next, bass, piano } = this.barNotes(bar);
		const stepSec = 60 / (info?.bpm || this.bpm) / 4;
		const programs = this.programs;
		if (!this.muted.has("drums")) for (const h of hitsAt(this.parts.drums.rows, inBar)) sound.drum(h.key, t, h.level);
		if (!this.muted.has("bass")) for (const b of bass) if (b.step === inBar) sound.note(programs.bass, b.midi, t, b.len * stepSec * 0.92, b.level);
		if (!this.muted.has("piano")) for (const p of piano) if (p.step === inBar) sound.note(programs.piano, p.midi, t, p.len * stepSec * 0.95, p.level);
		if (n === 0) this.startPerf = perfAt;
		this.cue(
			t,
			() => {
				if (inBar === 0) this.showBar(bar);
				if (chord.changes) {
					// a riff: the chord line follows the changes inside the bar, the keys the next notes
					const k = chord.changes.findIndex((c) => c.step === inBar);
					if (k >= 0) {
						const after = chord.changes[k + 1] || next.changes[0];
						this.$now.innerText = named(chord.changes[k].label);
						this.$next.innerText = ui("band_next", { chord: named(after.label) });
					}
					// a phone's chord-shapes: the one shape actually sounding right now, if the bar has more than one
					if (chord.pianoNotes) {
						const steps = [...new Set(chord.pianoNotes.map((p) => p.step))].filter((s) => s <= inBar);
						if (steps.length) this.querySelector("chord-shapes")?.setAttribute("current", `${bar}:${Math.max(...steps)}`);
					}
					this.riffHints(bar, inBar);
				} else if (inBar === 0) {
					this.$now.innerText = named(chord.symbol);
					this.$now.getAnimations?.().forEach((a) => (a.cancel(), a.play()));
					this.$next.innerText = ui("band_next", { chord: named(next.symbol) });
					this.showHints(chord, null);
				}
				this.showStep(inBar);
				if (inBar % 4 === 0) this.showBeat(inBar / 4);
				if (inBar === S - 4 && !chord.changes) this.showHints(chord, next);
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

	/*
		a riff's lit keys: for each part you play, the hit sounding now, else the next one
		(over the barline too). inBar -1: before the bar starts, so its first hits.
	*/
	riffHints(bar, inBar) {
		this.clearHints();
		if (!this.hints) return;
		const chords = this._chords;
		const here = chords[((bar % chords.length) + chords.length) % chords.length];
		const after = chords[(bar + 1) % chords.length];
		const S = this.stepsPerBar;
		const mark = (midi, kind) => document.querySelectorAll(`piano-note[midi="${midi}"]`).forEach((n) => n.setAttribute("jam-hint", kind));
		for (const part of ["bass", "piano"]) {
			if (!this.muted.has(part)) continue;
			const key = part === "bass" ? "bassNotes" : "pianoNotes";
			const notes = [...here[key], ...after[key].map((n) => ({ ...n, step: n.step + S }))];
			const now = notes.filter((n) => n.step <= inBar && inBar < n.step + n.len);
			const first = notes.find((n) => n.step > inBar);
			const soon = now.length ? now : first ? notes.filter((n) => n.step === first.step) : [];
			const kind = now.length ? (part === "bass" ? "bass" : "now") : "next";
			soon.forEach((n) => mark(n.midi, kind));
		}
	}

	/* listening */
	onNoteOff(ev) {
		const note = ev.detail || {};
		if (!this.playing || this.startPerf == null || !this.played) return;
		const p = this.played.findLast((p) => p.midi === note.midi && p.off == null);
		if (p) p.off = performance.now() - this.startPerf;
	}
	onNoteOn(ev) {
		const note = ev.detail || {};
		if (note.demo || !this.playing || this.startPerf == null || !note.name) return;
		const now = performance.now();
		if (this.played && note.midi != null) this.played.push({ midi: note.midi, on: now - this.startPerf });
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
	/*
		a riff, stopped: your notes to the nearest step, kept per loop bar from the last time
		it came round, and shown in the rolls (opened) next to the band's. No words on timing:
		without knowing the delay of your speakers or keyboard, we can't tell you you're late.
	*/
	trace() {
		const played = this.played || [];
		if (!played.length) return;
		const S = this.stepsPerBar;
		const n = this._chords.length;
		const stepMs = 60000 / this.bpm / 4;
		const last = new Map();
		const yours = new Map();
		for (const p of played) {
			const at = Math.round(p.on / stepMs);
			const bar = Math.floor(at / S);
			if (bar < 0) continue;
			const i = bar % n;
			if ((last.get(i) ?? -1) < bar) (last.set(i, bar), yours.set(i, []));
			if (last.get(i) !== bar) continue;
			const len = p.off == null ? 1 : Math.max(1, Math.min(S, Math.round((p.off - p.on) / stepMs)));
			yours.get(i).push({ midi: p.midi, step: at - bar * S, len: Math.min(len, S - (at - bar * S)), level: 0.6 });
		}
		this.yours = yours;
		const first = [...yours.keys()].sort((a, b) => a - b)[0] ?? 0;
		this.querySelector('details[name="band"]').open = true;
		this.showBar(first);
		this.$feedback.innerText = [this.$feedback.innerText, ui("band_trace")].filter(Boolean).join(" ");
	}
	feedback() {
		// every full bar the band played counts, played along or not
		const bars = this.startPerf == null ? 0 : Math.floor((performance.now() - this.startPerf) / ((60000 / this.bpm) * this.beats));
		const chords = this._chords;
		const slots = Array.from({ length: bars }, (_, i) => this.slots[i] || { chord: chords[i % chords.length], heard: new Set(), firstMs: null });
		const { result, lines } = judge(
			slots.map((s) => ({ label: label(s.chord), size: s.chord.names.length, heard: s.heard.size, firstMs: s.firstMs })),
			{ loop: chords.length, beatMs: 60000 / this.bpm, riff: !!this.riff },
		);
		this.result = result;
		return lines.map(([key, vars]) => ui(key, vars)).join(" ");
	}
}
