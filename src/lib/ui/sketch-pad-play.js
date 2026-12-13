/* <sketch-pad> playing and recording on the shared transport, and saving or sharing what it holds. Methods mixed into SketchPad. */
import { encode, tidy, quantise, MAX_BARS, MAX_LINK } from "../music/clip.js";
import { icon } from "./icons.js";
import { transport } from "../audio/transport.js";
import { player } from "../audio/player.js";
import { ui } from "../i18n/index.js";
import { saveMidi, saveAudio } from "./save-midi.js";
import { exportSpec } from "../music/export.js";
import { studio } from "../studio.js";
import { openWindow, dropWindow, heard, carrying, stopCarried, onNextPass, cancelNextPass } from "../audio/session.js";
import { current } from "../store/recordings.js";

/* home's loop: it plays on into this view when this is its take (audio/session.js carries it) */
const CARRIED = "scratch-loop";

export const playing = {
	/* opened on the take whose loop is playing: Play is its stop, nothing restarts (one project, two views) */
	showCarried() {
		const on = !this.playing && !this.recording && !this.counting && !!this.project && carrying(CARRIED) && player.isPlaying(CARRIED) && this.project.id === current()?.id;
		if (on === !!this.carried) return;
		this.carried = on;
		this.press(this.$play, on, on ? "stop" : "play", on ? "sketch_stop" : "sketch_play");
		// it plays on from its next pass as this sketch: what's drawn is what sounds, the playhead going through
		on ? onNextPass(CARRIED, (t) => this.takeOver(t)) : cancelNextPass(CARRIED);
	},
	/* the carried loop's pass begins at audio time t: stop it there and play this sketch from that downbeat, no gap */
	takeOver(t) {
		if (!this.carried) return;
		const ctx = document.querySelector("piano-audio")?.audioContext;
		this.carried = false;
		stopCarried();
		this.play({ lead: Math.max(0.005, t - (ctx?.currentTime ?? t)) });
	},
	/* Play, Stop, or the carried loop's stop */
	togglePlay() {
		if (this.carried) return void (stopCarried(), this.showCarried());
		this.playing ? this.stopPlaying() : this.play();
	},
	/* someone else runs the clock (home's loop carried in, a preview's alone): the sketch doesn't retune it, nor follow it */
	get clockIsOthers() {
		const o = transport.owner;
		return transport.running && o != null && o !== "sketch" && o !== "click";
	},
	get stepSec() {
		return (60 / this.clip.bpm) * (this.clip.beats / this.clip.steps);
	},
	/* these clips as a project for the player, on c's tempo and metre: a track each, each looping on its own length */
	playable(clips, c) {
		return {
			bpm: c.bpm,
			beats: c.beats,
			stepsPerBeat: c.steps / c.beats,
			swing: c.swing,
			// our own synths (x.sound) play as their GM program here, like on any player without them
			tracks: clips.map((x) => ({ program: x.program, drums: x.drums, muted: x.muted, clips: [{ len: x.steps * x.bars, notes: x.notes }] })),
		};
	},
	startFrame() {
		cancelAnimationFrame(this.raf);
		const frame = () => {
			if (!this.playing && !this.recording && !this.counting) return;
			this.frame();
			this.raf = requestAnimationFrame(frame);
		};
		this.raf = requestAnimationFrame(frame);
	},
	stopAll() {
		cancelNextPass(CARRIED); // gone, or recording: the carried loop isn't taken over
		player.stop("sketch");
		dropWindow("sketch");
		if (this._restoreClick === false) transport.setClick(false);
		this._restoreClick = null;
		cancelAnimationFrame(this.raf);
		for (const a of ["playing", "recording", "counting"]) {
			this[a] = false;
			this.removeAttribute(a);
		}
		this.$count.hidden = true;
		this.$roll.removeAttribute("step");
		this.simpleStep(-1);
		this.showSimple();
		if (this.$fall) this.showFall(null);
		this.press(this.$play, false, "play", "sketch_play");
		this.press(this.$record, false, "record", "sketch_record");
		this.showTools();
	},

	/* a toggle button: pressed or not, its icon and its word */
	press($b, on, glyph, word) {
		$b.setAttribute("aria-pressed", String(on));
		$b.innerHTML = icon(glyph);
		$b.setAttribute("aria-label", ui(word));
		$b.title = ui(word);
	},

	/* play: the clip loops on the shared transport until Stop */
	play({ lead = 0.08 } = {}) {
		if (!this.hasNotes()) return;
		this.stopAll();
		this.removeAttribute("fresh");
		const c = this.clip;
		this.playing = true;
		this.toggleAttribute("playing", true);
		this.press(this.$play, true, "stop", "sketch_stop");
		this.showTools();
		// every clip in the link sounds together, each looping on its own length (only the first is edited here)
		const all = this.all();
		this._pushing = true;
		player.play(this.playable(all, c), { owner: "sketch", lead });
		this._pushing = false;
		studio("play", { tracks: all.filter((x) => !x.muted).length });
		this.showSimple();
		this.startFrame();
	},
	stopPlaying() {
		this.stopAll();
	},

	/* record: a bar of clicks to count in, then what you play, on the shared transport, until Stop (or MAX_BARS) */
	record() {
		this.stopAll();
		this.removeAttribute("fresh");
		const pa = document.querySelector("piano-audio");
		const bpm = this.clip.bpm || this.bpm;
		this._before = this.clip;
		// what the dock plays on: a GM program, the drum kit, or one of our synths by name
		const id = pa?.selectedSoundId || "";
		const gm = id.match(/^gm-(\d+)$/);
		const { beats, steps, swing } = this.clip;
		// recording into a track among others keeps that track's instrument; a lone sketch takes the dock's
		const others = this.rest.others;
		const own = others.length ? { program: this._before.program, drums: this._before.drums, sound: this._before.sound } : { program: gm ? Number(gm[1]) : 0, drums: id === "gm-drums", sound: !gm && id && id !== "gm-drums" ? id : null };
		this.clip = tidy({ bpm, beats, steps, swing, bars: 1, ...own });
		this.selected = -1;
		this._pushing = true;
		transport.setBpm(bpm);
		transport.setBeats(beats);
		transport.setStepsPerBeat(Math.max(1, Math.round(steps / beats)));
		transport.setSwing(swing);
		this._restoreClick = transport.click;
		transport.setClick(true);
		this._pushing = false;
		// what you play from now is the take's (store/recordings.js): the session keeps the window on it
		openWindow({ owner: "sketch" });
		this.counting = true;
		this.toggleAttribute("counting", true);
		this.press(this.$record, true, "stop", "sketch_stop");
		this.say("sketch_count");
		this.show(true);
		// the other tracks play along while you record into this one (muted ones don't)
		player.play(this.playable(others, this.clip), { owner: "sketch", countIn: beats, lead: 0.12, quiet: true });
		this.downPerf = transport.perfOf(transport.t0);
		this.startFrame();
	},
	/* a key while recording: drawn at once (the take has it by then: its listener comes first, the draw after) */
	onNote(e) {
		if (!this.recording && !this.counting) return;
		const d = e.detail;
		if (!d || d.demo || d.midi == null) return;
		this._lastMidi = Number(d.midi);
		queueMicrotask(() => {
			const at = performance.now() - this.downPerf;
			this.drawTake(at);
			this.showFall(at);
		});
	},
	/* what's been played since Record, read from the take: ms from the downbeat; one still held ends at `at` (held: true) */
	playedSince(at) {
		const take = current();
		if (!take) return [];
		const ms = (x) => x + take.origin - this.downPerf;
		return heard("sketch", this.downPerf + at).map((n) => ({ midi: n.midi, on: ms(n.on), off: n.held ? Math.max(at, ms(n.on) + 1) : ms(n.off), vel: n.vel, held: n.held }));
	},
	/* what's been played so far, as the clip */
	take(at) {
		const c = this.clip;
		const all = this.playedSince(at);
		const steps = Math.max(0, at / (this.stepSec * 1000));
		const bars = Math.min(MAX_BARS, Math.max(1, Math.ceil((steps + 0.001) / c.steps)));
		return { ...c, bars, notes: quantise(all, c) };
	},
	drawTake(at) {
		if (!this.recording) return;
		const c = tidy(this.take(at));
		if (encode(c) === this._drawn) return;
		this._drawn = encode(c);
		this.clip = c;
		this.$roll.setAttribute("bars", c.bars);
		this.$roll.setAttribute("notes", JSON.stringify(c.notes));
		// what you just played is on screen, even off the dock's range
		if (this._lastMidi != null) this.$roll.showPitch(this._lastMidi);
	},
	frame() {
		const now = performance.now();
		if (this.counting || this.recording) {
			const at = now - this.downPerf;
			const beatMs = (60 / this.clip.bpm) * 1000;
			if (at < 0) {
				const n = String(this.clip.beats - Math.floor(-at / beatMs));
				this.$count.hidden = false;
				if (this.$count.textContent !== n && Number(n) >= 1) {
					this.$count.textContent = n;
					this.$count.removeAttribute("beat");
					void this.$count.offsetWidth;
					this.$count.setAttribute("beat", "");
				}
				return;
			}
			if (this.counting) {
				this.counting = false;
				this.recording = true;
				this.removeAttribute("counting");
				this.toggleAttribute("recording", true);
				this.$count.hidden = true;
				this.say("sketch_recording");
			}
			const step = Math.floor(at / (this.stepSec * 1000));
			if (step >= MAX_BARS * this.clip.steps) return this.stopRecording(true);
			this.showFall(at);
			if (String(step) !== this.$roll.getAttribute("step")) {
				this.drawTake(at);
				this.$roll.setAttribute("step", step);
			}
			return;
		}
		if (this.playing) {
			const total = this.clip.steps * this.clip.bars;
			const heard = transport.audibleAt();
			const step = Math.floor((heard - transport.t0) / this.stepSec);
			this.$roll.setAttribute("step", step < 0 ? -1 : step % total);
			this.simpleStep(step);
			this.showFall(Math.max(0, heard - transport.t0) * 1000);
		}
	},
	stopRecording(full = false) {
		const was = this.recording;
		const at = performance.now() - this.downPerf;
		const take = was ? this.take(at) : null;
		this.stopAll();
		if (!take || !take.notes.length) {
			this.clip = this._before;
			this.show();
			return this.say("sketch_nothing");
		}
		// stopped just after a barline, with nothing in the new bar: leave that bar out
		const stepMs = this.stepSec * 1000;
		const per = take.steps / take.beats;
		const into = (at / stepMs) % take.steps;
		const lastBar = take.bars - 1;
		if (take.bars > 1 && into < per && !take.notes.some((n) => n.step >= lastBar * take.steps)) take.bars--;
		this.clip = this._before;
		this.set(take);
		requestAnimationFrame(() => this.$roll.centre());
		this.say(full ? "sketch_full" : "sketch_recorded");
	},

	/* Save as MIDI: every clip in the link a track of its own (the sketch, then the layers), on the sketch's tempo and metre */
	saveMidi() {
		if (!this.hasNotes()) return;
		const s = this.spec();
		saveMidi(s.name, s);
		this.say("midi_saved");
		studio("save-midi");
	},
	/* Save as audio: the same tracks rendered offline (the muted ones left out), through the same sounds and reverb */
	async saveAudio() {
		if (!this.hasNotes()) return;
		const s = this.spec();
		s.tracks = s.tracks.filter((t, i) => !this.all()[i].muted);
		this.say("audio_rendering");
		try {
			await saveAudio(s.name, s);
			this.say("audio_saved");
			studio("save-audio");
		} catch (e) {
			this.say("audio_failed");
		}
	},
	/* every track as ticks, named; one pass of the longest (the one list both files are made from) */
	spec() {
		const clips = this.all();
		const c = this.clip;
		const tracks = clips.map((x, i) => ({ name: this.trackName(i), program: x.program, drums: x.drums, grid: x }));
		return exportSpec({ name: this.builtin?.title || ui("sketch_track"), bpm: c.bpm, beats: c.beats, tracks, pass: { steps: Math.max(...clips.map((x) => x.steps * x.bars)), grid: c } });
	},
	/* share: the native share sheet where there is one, else copy the link */
	async share() {
		if (!this.hasNotes()) return;
		const text = this.text;
		if (text.length + 1 > MAX_LINK) return this.say("sketch_too_long");
		const base = this.hasAttribute("link") ? location.href.split("#")[0] : new URL(this.getAttribute("share-to") || "/tools/sketchpad", location.href).href;
		const url = `${base}#${text}`;
		studio("share");
		try {
			if (navigator.share && matchMedia("(pointer: coarse)").matches) {
				await navigator.share({ title: ui("sketch_share_title"), url });
				return;
			}
		} catch (e) {
			if (e?.name === "AbortError") return;
		}
		try {
			await navigator.clipboard.writeText(url);
			this.say("sketch_copied");
		} catch (e) {
			this.say("sketch_copy_failed");
		}
	},
};
