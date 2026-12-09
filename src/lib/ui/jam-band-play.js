/* <jam-band> playing: its sound, starting and stopping on the shared transport, and each step's drums, bass and piano scheduled on the audio clock. Methods mixed into JamBand. */
import { FEELS, hitsAt } from "../music/patterns.js";
import { engine } from "../band/sounds.js";
import { transport } from "../audio/transport.js";
import { ui, named } from "../i18n/index.js";
import { label } from "./jam-band-chords.js";

export const playing = {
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
	},
	get programs() {
		const r = this.riff;
		if (r) return { bass: r.clips.bass.program, piano: r.clips.piano.program };
		return (FEELS[this.feel] || FEELS.rock).programs;
	},
	audition(key) {
		const ctx = this.audio();
		this.sound.drum(key, ctx.currentTime + 0.01, 0.8);
	},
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
	},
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
	},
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
	},
	cue(t, fn, step = false) {
		this.cues.push({ t, fn, step });
	},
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
	},

};
