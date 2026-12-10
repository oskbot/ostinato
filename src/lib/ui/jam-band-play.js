/* <jam-band> playing: its music as a project on the one player (drums, bass, piano: music/projects.js bandTracks), starting and stopping, and what each step shows. Methods mixed into JamBand. */
import { FEELS } from "../music/patterns.js";
import { transport } from "../audio/transport.js";
import { player } from "../audio/player.js";
import { bandTracks } from "../music/projects.js";
import { ui, named } from "../i18n/index.js";
import { label } from "./jam-band-chords.js";

/* the band plays through the page's <piano-audio>: the same context, clock, volume, limiter and reverb as
   the keys you play, and a little more of the reverb (it sits in the same room) */
const REVERB = 0.15;

export const playing = {
	/* what sounds: the chords as the band plays them, the parts you play left out */
	get project() {
		return { stepsPerBeat: 4, len: this.stepsPerBar * this._chords.length, count: { first: [37, 0.9], rest: [37, 0.9] }, tracks: bandTracks(this._chords, this.parts, { programs: this.programs, muted: this.muted, steps: this.stepsPerBar }) };
	},
	/* a part muted, a pattern picked, a drum step tapped: heard from the next step on */
	restage() {
		if (this.playing && this._chords) player.update("band", this.project);
	},
	get programs() {
		const r = this.riff;
		if (r) return { bass: r.clips.bass.program, piano: r.clips.piano.program };
		return (FEELS[this.feel] || FEELS.rock).programs;
	},
	audition(key) {
		player.hit("band", { drum: key, level: 0.8, delay: 0.01, reverb: REVERB });
	},
	start() {
		// make sure the right hand's keys are on screen
		const chords = this.chords;
		const show = this.riff
			? chords.flatMap((c) => [...(this.muted.has("piano") || !this.muted.has("bass") ? c.voicing : []), ...(this.muted.has("bass") ? c.bassNotes.map((n) => n.midi) : [])])
			: chords.flatMap((c) => c.voicing);
		this.dispatchEvent(new CustomEvent("notes:show", { bubbles: true, detail: { midi: show } }));
		this._chords = chords;
		this.played = [];
		this.yours = null;
		this.playing = true;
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
		player.play(this.project, {
			owner: "band",
			countIn: this.beats,
			countInClick: false,
			lead: 0.1,
			quiet: true, // tempo, metre and swing are set above
			fade: 0.05,
			reverb: REVERB,
			onCount: (beat, t) => this.countBeat(beat, t),
			onStep: (n, t, info) => this.showStepAt(n, t, info),
		});
		this._pushing = false;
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
		player.stop("band");
		cancelAnimationFrame(this.raf);
		this.cues = [];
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
	/* a beat of the count-in (the player plays its stick): counted out, the first chord said, its keys lit on the last */
	countBeat(beat, t) {
		const chords = this._chords;
		this.cue(t, () => {
			this.showBeat(beat);
			this.$now.innerText = `${beat + 1}…`;
			this.$next.innerText = ui("band_then", { chord: chords[0].changes ? named(chords[0].changes[0].label) : label(chords[0]) });
			if (beat === 0) this.showBar(0);
			if (beat === this.beats - 1) chords[0].riffBar != null ? this.riffHints(0, -1) : this.showHints(null, chords[0]);
		});
	},
	/* a step the player has just scheduled: what shows when it's heard */
	showStepAt(n, t) {
		const S = this.stepsPerBar;
		const bar = Math.floor(n / S);
		const inBar = n % S;
		const { chord, next } = this.barNotes(bar);
		if (n === 0) this.startPerf = transport.perfOf(t);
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
