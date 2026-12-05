/*
	<jam-band chords='["Am","F","C","G"]' bpm="70" beats="4"></jam-band>

	A small backing band (drums + bass) that loops a chord progression,
	lights the current and next chord on every piano-layout of the page,
	and listens to what you play to give musical feedback when you stop.
	Events: jam:end { bars, full, passed } when it stops; passed is a full
	round of the loop with every chord found.
*/

import { parseChord as parse } from "../music/chords.js";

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

const STYLE = `
jam-band { display: block; margin: 1.5rem 0; padding: 1rem 1.1rem; border-radius: var(--radius, 0.6rem); background: white; box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08); }
jam-band[playing] { position: sticky; top: 0.5rem; z-index: 5; }
jam-band jam-chords { display: flex; align-items: baseline; gap: 1rem; min-height: 3.5rem; }
jam-band jam-chord[now] { font-size: 2.6rem; font-weight: 700; line-height: 1.1; }
jam-band jam-chord[next] { font-size: 1.3rem; opacity: 0.5; }
jam-band jam-beats { display: flex; gap: 0.5rem; margin: 0.6rem 0 0.9rem; }
jam-band jam-beat { display: inline-block; width: 1rem; height: 1rem; border-radius: 50%; border: 2px solid currentColor; opacity: 0.3; }
jam-band jam-beat[on] { background: var(--color-hint-deep, orange); border-color: var(--color-hint-deep, orange); opacity: 1; }
jam-band menu { display: flex; flex-wrap: wrap; gap: 0.6rem 1.2rem; align-items: center; padding: 0; margin: 0; }
jam-band menu button[name="play"] { flex: 1 1 100%; font-size: 1.15rem; font-weight: 600; padding: 0.75rem 1rem; border: 0; border-radius: var(--radius, 0.6rem); background: var(--color-accent, teal); color: white; }
jam-band[playing] menu button[name="play"] { background: var(--color-text, black); }
jam-band menu label { display: flex; align-items: center; gap: 0.4rem; font-size: 0.9rem; }
jam-band menu input[name="tempo"] { width: 7rem; }
jam-band jam-feedback { display: block; margin-top: 0.8rem; font-style: italic; }
jam-band jam-feedback:empty { display: none; }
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
		return ["chords", "feel"];
	}
	attributeChangedCallback(name, before, after) {
		if (!this.$play || before === after) return;
		this.stop();
		if (name === "feel") this.feel = after || "rock";
		this.render();
	}
	get beats() {
		return Number(this.getAttribute("beats")) || 4;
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
		this.hints = true;
		this._onNoteOn = this.onNoteOn.bind(this);
		document.addEventListener("noteon", this._onNoteOn, true);
		this.render();
	}
	disconnectedCallback() {
		document.removeEventListener("noteon", this._onNoteOn, true);
		this.stop();
	}

	render() {
		this.innerHTML = `
			<jam-chords><jam-chord now>${this.chords.map((c) => c.label).join(" ")}</jam-chord><jam-chord next></jam-chord></jam-chords>
			<jam-beats>${"<jam-beat></jam-beat>".repeat(this.beats)}</jam-beats>
			<menu>
				<button name="play">▶ Play with the band</button>
				<label>tempo <input name="tempo" type="range" min="50" max="130" value="${this.bpm}"> <output name="bpm">${this.bpm}</output></label>
				<label><input name="hints" type="checkbox" checked> light the keys</label>
			</menu>
			<jam-feedback></jam-feedback>`;
		this.$now = this.querySelector("jam-chord[now]");
		this.$next = this.querySelector("jam-chord[next]");
		this.$beats = [...this.querySelectorAll("jam-beat")];
		this.$feedback = this.querySelector("jam-feedback");
		this.$play = this.querySelector('[name="play"]');
		this.$tempo = this.querySelector('[name="tempo"]');
		this.$play.addEventListener("click", () => (this.playing ? this.stop() : this.start()));
		this.$tempo.addEventListener("input", (e) => {
			this.bpm = Number(e.target.value);
			this.setAttribute("bpm", this.bpm);
			this.querySelector('[name="bpm"]').value = this.bpm;
		});
		this.querySelector('[name="hints"]').addEventListener("change", (e) => {
			this.hints = e.target.checked;
			if (!this.hints) this.clearHints();
		});
	}

	/* audio */
	start() {
		// make sure the right hand's keys are on screen
		this.dispatchEvent(new CustomEvent("notes:show", { bubbles: true, detail: { midi: this.chords.flatMap((c) => c.voicing) } }));
		this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
		this.ctx.resume();
		this.out = this.ctx.createGain();
		this.out.gain.value = 0.6;
		this.out.connect(this.ctx.destination);
		this.noise ||= this.makeNoise();
		this.playing = true;
		this.step = -this.beats * 2; // count-in: one bar, in eighth notes
		this.nextTime = this.ctx.currentTime + 0.1;
		this.slots = []; // by bar: { chord, onset (perf ms), heard: Set, firstMs }
		this.startPerf = null;
		this.$feedback.innerText = "";
		this.$play.innerText = "■ Stop";
		this.$tempo.disabled = true;
		this.toggleAttribute("playing", true);
		this.timer = setInterval(() => this.schedule(), 25);
	}
	stop() {
		if (!this.playing) return;
		this.playing = false;
		clearInterval(this.timer);
		this.uiTimers?.forEach(clearTimeout);
		this.uiTimers = [];
		this.out?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
		this.$play.innerText = "▶ Play with the band";
		this.$tempo.disabled = false;
		this.toggleAttribute("playing", false);
		this.$beats.forEach((b) => b.removeAttribute("on"));
		this.clearHints();
		this.$now.innerText = this.chords.map((c) => c.label).join(" ");
		this.$next.innerText = "";
		this.$feedback.innerText = this.feedback();
		// tell the page how it went: a full round of the loop with every chord found is a pass
		const r = this.result || {};
		this.dispatchEvent(new CustomEvent("jam:end", { bubbles: true, detail: r }));
	}
	schedule() {
		const eighth = 60 / this.bpm / 2;
		while (this.nextTime < this.ctx.currentTime + 0.12) {
			this.playStep(this.step, this.nextTime);
			this.nextTime += eighth;
			this.step++;
		}
	}
	playStep(step, t) {
		const beatsPerBar = this.beats;
		const stepsPerBar = beatsPerBar * 2;
		const perfAt = performance.now() + (t - this.ctx.currentTime) * 1000;
		const ui = (fn) => (this.uiTimers ||= []).push(setTimeout(fn, Math.max(0, perfAt - performance.now())));
		if (step < 0) {
			// count-in: sticks on every beat
			if (step % 2 === 0) {
				this.hat(t, 0.5, 0.08);
				const beat = (step + stepsPerBar) / 2;
				ui(() => {
					this.showBeat(beat);
					this.$now.innerText = `${beat + 1}…`;
					this.$next.innerText = `then ${this.chords[0].label}`;
					if (beat === beatsPerBar - 1) this.showHints(null, this.chords[0]);
				});
			}
			return;
		}
		const chords = this.chords;
		const bar = Math.floor(step / stepsPerBar);
		const inBar = step % stepsPerBar;
		const chord = chords[bar % chords.length];
		const next = chords[(bar + 1) % chords.length];
		const beat = inBar / 2;
		if (this.feel === "swing") this.swing(chord, next, inBar, t);
		else this.rock(chord, next, inBar, t, stepsPerBar);
		if (step === 0) this.startPerf = perfAt;
		if (inBar % 2 === 0) {
			ui(() => {
				this.showBeat(beat);
				if (beat === 0) {
					this.$now.innerText = chord.label;
					this.$next.innerText = `next ${next.label}`;
					this.showHints(chord, null);
				}
				if (beat === beatsPerBar - 1) this.showHints(chord, next);
			});
		}
	}
	makeNoise() {
		const len = this.ctx.sampleRate;
		const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
		const d = buf.getChannelData(0);
		for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
		return buf;
	}
	env(t, peak, decay) {
		const g = this.ctx.createGain();
		g.gain.setValueAtTime(0.0001, t);
		g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
		g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
		g.connect(this.out);
		return g;
	}
	// rock: kick on 1, the "and" of 2, and 3; snare on 2 and 4; hats on eighths;
	// bass root on 1 and 3, a pickup on the "and" of 4 toward the next chord
	rock(chord, next, inBar, t, stepsPerBar) {
		this.hat(t, inBar % 2 ? 0.12 : 0.2);
		if (inBar === 0 || inBar === 3 || inBar === 4) this.kick(t);
		if (inBar === 2 || inBar === 6) this.snare(t);
		if (inBar === 0 || inBar === 4) this.bass(chord.bass, t, eighthSec(this.bpm) * 3.5);
		if (inBar === stepsPerBar - 1) this.bass(next.bass, t, eighthSec(this.bpm) * 0.9, 0.5);
	}
	// swing: ride on every beat plus the swung "and" of 2 and 4, hi-hat foot on 2 and 4,
	// and a walking bass: root, third, fifth, then a half step into the next root
	swing(chord, next, inBar, t) {
		const e = eighthSec(this.bpm);
		const beat = inBar / 2;
		if (inBar % 2 === 0) {
			this.ride(t, beat % 2 ? 0.16 : 0.11);
			if (beat % 2) this.hat(t, 0.06, 0.03);
			const third = chord.voicing[1] - chord.voicing[0];
			const walk = [chord.bass, chord.bass + third, chord.bass + 7, next.bass + (next.bass > chord.bass ? -1 : 1)];
			this.bass(walk[beat % 4], t, e * 1.8, beat === 0 ? 0.75 : 0.6);
		} else if (inBar === 3 || inBar === 7) {
			this.ride(t + e / 3, 0.08); // the skip, played late: that is the swing
		}
	}
	ride(t, peak) {
		this.hat(t, peak, 0.25);
	}
	kick(t) {
		const o = this.ctx.createOscillator();
		o.frequency.setValueAtTime(130, t);
		o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
		o.connect(this.env(t, 0.9, 0.35));
		o.start(t);
		o.stop(t + 0.4);
	}
	snare(t) {
		const n = this.ctx.createBufferSource();
		n.buffer = this.noise;
		const f = this.ctx.createBiquadFilter();
		f.type = "bandpass";
		f.frequency.value = 1800;
		n.connect(f).connect(this.env(t, 0.5, 0.18));
		n.start(t);
		n.stop(t + 0.2);
	}
	hat(t, peak = 0.15, decay = 0.04) {
		const n = this.ctx.createBufferSource();
		n.buffer = this.noise;
		const f = this.ctx.createBiquadFilter();
		f.type = "highpass";
		f.frequency.value = 7000;
		n.connect(f).connect(this.env(t, peak, decay));
		n.start(t);
		n.stop(t + decay + 0.02);
	}
	bass(midi, t, dur, level = 0.7) {
		const o = this.ctx.createOscillator();
		o.type = "triangle";
		o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
		const f = this.ctx.createBiquadFilter();
		f.type = "lowpass";
		f.frequency.value = 600;
		const g = this.ctx.createGain();
		g.gain.setValueAtTime(0.0001, t);
		g.gain.exponentialRampToValueAtTime(level, t + 0.01);
		g.gain.setTargetAtTime(0.0001, t + dur, 0.05);
		o.connect(f).connect(g).connect(this.out);
		o.start(t);
		o.stop(t + dur + 0.3);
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
		const chords = this.chords;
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
		const chords = this.chords;
		const slots = Array.from({ length: bars }, (_, i) => this.slots[i] || { chord: chords[i % chords.length], heard: new Set(), firstMs: null });
		const played = slots.filter((s) => s.heard.size);
		this.result = { bars: slots.length, full: 0, passed: false };
		if (!slots.length) return "";
		if (!played.length) return "The band played alone that time. Join in on the next round, even with one note.";
		const lines = [];
		const full = slots.filter((s) => s.heard.size === s.chord.names.length).length;
		this.result = { bars: slots.length, full, passed: full === slots.length && slots.length >= chords.length };
		if (full === slots.length) lines.push("You found every chord.");
		else {
			const misses = {};
			slots.filter((s) => s.heard.size < s.chord.names.length).forEach((s) => (misses[s.chord.label] = (misses[s.chord.label] || 0) + 1));
			const worst = Object.entries(misses).sort((a, b) => b[1] - a[1])[0][0];
			lines.push(full ? `Most chords landed; ${worst} kept slipping away. Try it alone a few times, slowly.` : `The chords are still forming. Start with just the bass note, then add the rest.`);
		}
		const times = played.map((s) => s.firstMs).filter((x) => x !== null);
		const avg = times.reduce((a, b) => a + b, 0) / (times.length || 1);
		const beatMs = 60000 / this.bpm;
		if (avg > beatMs * 0.35) lines.push("You come in late; feel the chord on the beat, not after it. Look ahead at the next one.");
		else if (avg < -beatMs * 0.1) lines.push("You're rushing a little. Let the band land first.");
		else if (full) lines.push("Right on the beat. Nice and steady. Try it with the keys unlit.");
		return lines.join(" ");
	}
}

const eighthSec = (bpm) => 60 / bpm / 2;
