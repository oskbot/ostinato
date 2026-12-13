/* <jam-band> listening to you: the beat, the keys it lights for your next notes, what you played, and how it went. Methods mixed into JamBand. */
import { bassNotes, pianoNotes } from "../music/patterns.js";
import { ui } from "../i18n/index.js";
import { riff } from "../music/riffs.js";
import { judge } from "./jam-judge.js";
import { label } from "./jam-band-chords.js";

export const listening = {
	/* keys */
	showBeat(beat) {
		this.$beats.forEach((b, i) => (i === beat ? b.setAttribute("on", "") : b.removeAttribute("on")));
	},
	clearHints() {
		document.querySelectorAll("piano-note[jam-hint]").forEach((n) => n.removeAttribute("jam-hint"));
	},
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
	},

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
	},

	/* listening */
	onNoteOff(ev) {
		const note = ev.detail || {};
		if (!this.playing || this.startPerf == null || !this.played) return;
		const p = this.played.findLast((p) => p.midi === note.midi && p.off == null);
		if (p) p.off = performance.now() - this.startPerf;
	},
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
	},
	/* guide-tones: a seventh chord is also found by its third and seventh alone */
	guided(slot) {
		const n = slot.chord.names;
		return this.hasAttribute("guide-tones") && n.length >= 4 && slot.heard.has(n[1]) && slot.heard.has(n[3]);
	},
	take(slot, name, at) {
		if (!slot.chord.names.includes(name)) return (slot.wrong = (slot.wrong || 0) + 1);
		slot.heard.add(name);
		if (slot.firstMs === null) slot.firstMs = at - slot.onset;
	},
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
	},
	feedback() {
		// every full bar the band played counts, played along or not
		const bars = this.startPerf == null ? 0 : Math.floor((performance.now() - this.startPerf) / ((60000 / this.bpm) * this.beats));
		const chords = this._chords;
		const slots = Array.from({ length: bars }, (_, i) => this.slots[i] || { chord: chords[i % chords.length], heard: new Set(), firstMs: null });
		const { result, lines } = judge(
			slots.map((s) => ({ label: label(s.chord), size: s.chord.names.length, heard: this.guided(s) ? s.chord.names.length : s.heard.size, firstMs: s.firstMs })),
			{ loop: chords.length, beatMs: 60000 / this.bpm, riff: !!this.riff },
		);
		this.result = result;
		return lines.map(([key, vars]) => ui(key, vars)).join(" ");
	},
};
