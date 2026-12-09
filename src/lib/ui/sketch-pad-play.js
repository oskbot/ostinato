/* <sketch-pad> playing and recording on the shared transport, and saving or sharing what it holds. Methods mixed into SketchPad. */
import { encode, tidy, quantise, beatOf, MAX_BARS, MAX_LINK, VEL } from "../music/clip.js";
import { engine } from "../band/sounds.js";
import { icon } from "./icons.js";
import { transport } from "../audio/transport.js";
import { ui } from "../i18n/index.js";
import { saveMidi, saveAudio, fromGrid } from "./save-midi.js";
import { PPQ } from "../music/midi-file.js";
import { studio } from "../studio.js";

export const playing = {
	/* sound: through the page's piano-audio when there is one (its volume, reverb and limiter) */
	audio() {
		const pa = document.querySelector("piano-audio");
		const ctx = pa?.audioContext || (this.ownCtx ||= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }));
		if (ctx !== this.ctx) {
			this.ctx = ctx;
			this.out = ctx.createGain();
			if (pa?.mainGainNode) this.out.connect(pa.mainGainNode);
			else {
				const master = ctx.createGain();
				master.gain.value = 0.3;
				this.out.connect(master).connect(ctx.destination);
			}
			this.sound = engine(ctx, this.out);
		}
		ctx.resume();
		this.out.gain.cancelScheduledValues(ctx.currentTime);
		this.out.gain.setValueAtTime(1, ctx.currentTime);
		return ctx;
	},
	get stepSec() {
		return (60 / this.clip.bpm) * (this.clip.beats / this.clip.steps);
	},
	/* seconds from the start to step n of a loop that keeps going: swing moves the off-beats */
	timeOf(n) {
		const c = this.clip;
		const total = c.steps * c.bars;
		const loops = Math.floor(n / total);
		return (60 / c.bpm) * (loops * c.beats * c.bars + beatOf(n % total, c));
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
		this._unStep?.();
		this._unStep = null;
		transport.stop("sketch");
		if (this._restoreClick === false) transport.setClick(false);
		this._restoreClick = null;
		cancelAnimationFrame(this.raf);
		if (this.out && this.ctx) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
		for (const a of ["playing", "recording", "counting"]) {
			this[a] = false;
			this.removeAttribute(a);
		}
		this.$count.hidden = true;
		this.$roll.removeAttribute("step");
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
	play() {
		if (!this.clip.notes.length) return;
		this.stopAll();
		this.removeAttribute("fresh");
		this.audio();
		const c = this.clip;
		// every clip in the link sounds together, each looping on its own length (only the first is edited here)
		const parts = this.all().filter((x) => !x.muted).map((x) => ({ x, total: x.steps * x.bars, byStep: Map.groupBy(x.notes, (n) => n.step) }));
		this._pushing = true;
		transport.setBpm(c.bpm);
		transport.setBeats(c.beats);
		transport.setStepsPerBeat(Math.max(1, Math.round(c.steps / c.beats)));
		transport.setSwing(c.swing);
		this._pushing = false;
		this.playing = true;
		this.toggleAttribute("playing", true);
		this.press(this.$play, true, "stop", "sketch_stop");
		this.showTools();
		this._unStep = this.along(parts, c);
		transport.start({ owner: "sketch", lead: 0.08 });
		studio("play", { tracks: parts.length });
		this.startFrame();
	},
	/* the tracks that sound, each looping on its own length, on the transport's steps */
	along(parts, c) {
		return transport.onStep((n, t, _dur, info) => {
			if (n < 0) return;
			const sec = (60 / info.bpm) * (c.beats / c.steps);
			for (const { x, total, byStep } of parts)
				for (const note of byStep.get(n % total) || []) {
					// our own synths (x.sound) play as their GM program here, like on any player without them
					const level = (note.vel ?? VEL) / 127;
					if (x.drums) this.sound.drum(note.midi, t, level);
					else this.sound.note(x.program, note.midi, t, note.len * sec * 0.95, level);
				}
		});
	},
	stopPlaying() {
		this.stopAll();
	},

	/* record: a bar of clicks to count in, then what you play, on the shared transport, until Stop (or MAX_BARS) */
	record() {
		this.stopAll();
		this.removeAttribute("fresh");
		this.audio();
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
		this.held = new Map();
		this.played = [];
		this.counting = true;
		this.toggleAttribute("counting", true);
		this.press(this.$record, true, "stop", "sketch_stop");
		this.say("sketch_count");
		this.show(true);
		// the other tracks play along while you record into this one (muted ones don't)
		const along = others.filter((x) => !x.muted).map((x) => ({ x, total: x.steps * x.bars, byStep: Map.groupBy(x.notes, (n) => n.step) }));
		if (along.length) this._unStep = this.along(along, this.clip);
		transport.start({ owner: "sketch", countIn: beats, lead: 0.12 });
		this.downPerf = transport.perfOf(transport.t0);
		this.startFrame();
	},
	onNote(e) {
		if (!this.recording && !this.counting) return;
		const d = e.detail;
		if (!d || d.demo || d.midi == null) return;
		const at = performance.now() - this.downPerf;
		const midi = Number(d.midi);
		const was = this.held.get(midi);
		if (was) this.played.push({ midi, on: was.on, off: at, vel: was.vel });
		this.held.delete(midi);
		if (e.type === "noteon") this.held.set(midi, { on: at, vel: Number(d.velocity) || VEL });
		this._lastMidi = midi;
		this.drawTake(at);
		this.showFall(at);
	},
	/* what's been played so far, as the clip */
	take(at) {
		const c = this.clip;
		const all = [...this.played, ...[...this.held].map(([midi, h]) => ({ midi, on: h.on, off: Math.max(at, h.on + 1), vel: h.vel }))];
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
		if (!this.clip.notes.length) return;
		const s = this.spec();
		saveMidi(s.name, s);
		this.say("midi_saved");
		studio("save-midi");
	},
	/* Save as audio: the same tracks rendered offline (the muted ones left out), through the same sounds and reverb */
	async saveAudio() {
		if (!this.clip.notes.length) return;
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
		const names = clips.map((_, i) => this.trackName(i));
		const c = this.clip;
		const perStep = PPQ / (c.steps / c.beats);
		const lengthTicks = Math.max(...clips.map((x) => x.steps * x.bars)) * perStep;
		return { name: this.builtin?.title || ui("sketch_track"), bpm: c.bpm, beats: c.beats, tracks: fromGrid(clips, names), lengthTicks };
	},
	/* share: the native share sheet where there is one, else copy the link */
	async share() {
		if (!this.clip.notes.length) return;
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
