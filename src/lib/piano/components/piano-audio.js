/*
  <piano-audio> makes the sound: a General MIDI synth on the Web Audio API.

  Attributes:
  - sound: the sound id for the keys (a GM program is "gm-0" … "gm-127",
    "gm-drums" is the channel 10 kit; older ones: "piano", "fm-epiano", "pad", "bell"…)
  - program: 0..127, the same as sound="gm-<program>"

  Methods:
  - playNote({ midi, velocity?, channel? }) / stopNote({ midi, channel? })
  - midiMessage(bytes): any raw MIDI message, on any of the 16 channels:
    note on/off with velocity, program change, channel 10 drums, CC1 modulation,
    CC7 volume, CC10 pan, CC11 expression, CC64 sustain, CC91 reverb,
    CC120/123 all off, CC121 reset, RPN 0 bend range, pitch bend
  - sustainOn() / sustainOff(), allNotesOff()

  Events: sound:change { id, program, name, family } when the sound changes.
  Listens on document for sound:select { id } or { program } (any page can
  switch the dock's sound).
*/
import { soundRegistry } from "../sound-registry.js";
import { MIDI_NOTES_MAP } from "../midi-gm.js";
import { registerPianoSynth } from "../synths/piano.js";
import { registerWaveSine } from "../synths/wave-sine.js";
import { registerWaveSquare } from "../synths/wave-square.js";
import { registerWaveTriangle } from "../synths/wave-triangle.js";
import { registerWaveSawtooth } from "../synths/wave-sawtooth.js";
import { registerAudioSynthPiano } from "../synths/as-piano.js";
import { registerAudioSynthOrgan } from "../synths/as-organ.js";
import { registerAudioSynthOrgan2 } from "../synths/as-organ2.js";
import { registerAudioSynthAcoustic } from "../synths/as-acoustic.js";
import { registerAudioSynthEdm } from "../synths/as-edm.js";
import { registerFmEpiano } from "../synths/fm-epiano.js";
import { registerPad } from "../synths/pad.js";
import { registerBell } from "../synths/bell.js";
import { registerChipLead } from "../synths/chip-lead.js";
import { registerGeneralMidi, gmSoundId, DRUMS_ID } from "../synths/gm.js";
import { GM_FAMILIES, DRUM_CHOKE, DRUM_CHANNEL } from "../synths/gm-names.js";
import { mtof } from "../synths/gm-voice.js";
import { Synth } from "../../libs/audiosynth.js";
import { REVERB, valueFromMidi, midiFromValue } from "../../audio/devices.js";
import { deviceParam, setDeviceParam } from "../../store/devices.js";
import { ui } from "../../i18n/index.js";
import { settings, setSettings } from "../../store/settings.js";

const DEFAULT_SOUND = "gm-0";
const MAX_VOICES = 32; // sounding at once, releases included; the oldest go first
const NOTE_OFF = 0x80, NOTE_ON = 0x90, CC = 0xb0, PROGRAM = 0xc0, BEND = 0xe0;

export function registerAllSounds() {
	registerGeneralMidi();
	registerPianoSynth();
	registerFmEpiano();
	registerPad();
	registerBell();
	registerChipLead();
	registerWaveSine();
	registerWaveSquare();
	registerWaveTriangle();
	registerWaveSawtooth();
	registerAudioSynthPiano();
	registerAudioSynthOrgan();
	registerAudioSynthOrgan2();
	registerAudioSynthAcoustic();
	registerAudioSynthEdm();
}

export default class PianoAudio extends HTMLElement {
	static get observedAttributes() {
		return ["sound", "program"];
	}
	get MAX_GAIN() {
		return 0.5;
	}
	get sustainPedalActive() {
		return !!this.channels?.[0]?.sustain;
	}
	get selectedSoundId() {
		return this._sound || DEFAULT_SOUND;
	}
	set selectedSoundId(id) {
		this.setSound(id);
	}

	constructor() {
		super();
		this.adsr = { attack: 10, decay: 400, sustain: 600, release: 300 };
		this.voices = new Map(); // "channel:midi" -> voice
		this.sounding = []; // every voice still making sound, oldest first
		this.channels = [];
	}

	connectedCallback() {
		registerAllSounds();
		if (!this.audioContext) this.setupAudio();
		let initial = this.getAttribute("sound");
		if (!initial && this.hasAttribute("program")) initial = gmSoundId(Number(this.getAttribute("program")));
		if (!initial) {
			initial = settings().sound;
		}
		this.setSound(soundRegistry.has(initial) ? initial : DEFAULT_SOUND, { quiet: true });
		this._onSelect = (e) => {
			const d = e.detail || {};
			const id = d.id || (d.drums ? DRUMS_ID : Number.isInteger(d.program) ? gmSoundId(d.program) : null);
			if (id) this.setSound(id, { save: true });
		};
		document.addEventListener("sound:select", this._onSelect);
		this._onDeviceParam = (e) => {
			const d = e.detail || {};
			if (d.device !== "reverb" || d.param !== "amount" || d.source === "midi") return;
			const cc = midiFromValue(REVERB.params[0], d.value);
			for (const ch of this.channels) if (ch) this.setReverb(ch, cc);
		};
		document.addEventListener("device:param", this._onDeviceParam);
		if (!this.querySelector("select")) this.render();
		// the picker's own words follow the page's language (the sound names are names, and stay)
		this._onLang ??= () => {
			const $s = this.querySelector('select[name="sound"]');
			$s?.setAttribute("aria-label", ui("sound"));
			const $g = $s?.querySelector("optgroup[data-own]");
			if ($g) $g.label = ui("sounds");
		};
		document.addEventListener("lang:change", this._onLang);
	}
	disconnectedCallback() {
		document.removeEventListener("sound:select", this._onSelect);
		document.removeEventListener("device:param", this._onDeviceParam);
		document.removeEventListener("lang:change", this._onLang);
		this.allNotesOff();
	}
	attributeChangedCallback(name, old, value) {
		if (!this.audioContext || old === value || value == null) return;
		if (name === "sound") this.setSound(value);
		if (name === "program") this.setSound(gmSoundId(Number(value)));
	}

	// ctx: an AudioContext to play into (an OfflineAudioContext renders faster than real time, for tests)
	setupAudio(ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" })) {
		this.audioContext = ctx;
		// main volume -> a gentle limiter -> out, so ten notes at once never clip
		this.limiter = ctx.createDynamicsCompressor();
		this.limiter.threshold.value = -8;
		this.limiter.knee.value = 6;
		this.limiter.ratio.value = 6;
		this.limiter.attack.value = 0.003;
		this.limiter.release.value = 0.15;
		this.limiter.connect(ctx.destination);
		this.mainGainNode = ctx.createGain();
		this.mainGainNode.gain.value = 0.3;
		this.mainGainNode.connect(this.limiter);
		Synth.setVolume(0.2);
		this.setupReverb();
	}

	setupReverb() {
		const ctx = this.audioContext;
		const length = Math.floor(ctx.sampleRate * 1.4);
		const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
		for (let c = 0; c < 2; c++) {
			const data = impulse.getChannelData(c);
			for (let i = 0; i < length; i++) {
				const t = i / length;
				data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3) * Math.min(1, i / (ctx.sampleRate * 0.008));
			}
		}
		this.reverb = ctx.createConvolver();
		this.reverb.buffer = impulse;
		this.reverbWetGain = ctx.createGain();
		this.reverbWetGain.gain.value = 0.35;
		this.reverb.connect(this.reverbWetGain);
		this.reverbWetGain.connect(this.mainGainNode);
	}

	/* ---- channels: volume, pan, bend and sustain live here ---- */
	channel(n = 0) {
		if (this.channels[n]) return this.channels[n];
		const ctx = this.audioContext;
		const gain = ctx.createGain();
		const pan = ctx.createStereoPanner();
		const send = ctx.createGain();
		gain.connect(pan).connect(this.mainGainNode);
		pan.connect(send).connect(this.reverb);
		const ch = {
			n,
			gain,
			pan,
			send,
			bendCents: 0,
			targets: new Set(), // every sounding source's detune: { param, base }
			program: 0,
			volume: 100,
			expression: 127,
			sustain: false,
			held: new Set(), // keys let go while the pedal is down
			bendRange: 2,
			rpn: [127, 127],
			mod: null, // mod-wheel vibrato, once the wheel has moved
			modLfo: null,
		};
		this.channels[n] = ch;
		this.applyLevel(ch);
		this.setReverb(ch, midiFromValue(REVERB.params[0], deviceParam("reverb", "amount")));
		return ch;
	}
	applyLevel(ch) {
		// MIDI volume and expression are heard as a square law (GM recommends 40·log10)
		const v = (ch.volume / 127) ** 2 * (ch.expression / 127) ** 2;
		ch.gain.gain.setTargetAtTime(v / (100 / 127) ** 2, this.audioContext.currentTime, 0.01);
	}
	setReverb(ch, value) {
		ch.send.gain.setTargetAtTime((value / 127) * 0.5, this.audioContext.currentTime, 0.02);
	}
	soundFor(ch) {
		if (ch.n === DRUM_CHANNEL) return DRUMS_ID;
		if (ch.n === 0) return this.selectedSoundId;
		return gmSoundId(ch.program);
	}

	/* ---- the sound the keys play ---- */
	setSound(id, { quiet = false, save = false } = {}) {
		if (!soundRegistry.has(id) || id === this._sound) return;
		this._sound = id;
		const p = soundRegistry.get(id);
		if (this.channels[0] && Number.isInteger(p.program)) this.channels[0].program = p.program;
		if (this.getAttribute("sound") !== id) this.setAttribute("sound", id);
		const $select = this.querySelector("select");
		if ($select) $select.value = id;
		if (save) {
			setSettings({ sound: id });
		}
		if (!quiet) {
			this.dispatchEvent(
				new CustomEvent("sound:change", {
					bubbles: true,
					detail: { id, program: p.program ?? null, name: p.label, family: p.family || null },
				}),
			);
		}
	}

	getMidiNoteInfo(midiNote) {
		return MIDI_NOTES_MAP[midiNote];
	}

	wake() {
		// iOS: resume inside the gesture, before anything async
		const ctx = this.audioContext;
		if (ctx && ctx.state !== "running" && !ctx.startRendering) ctx.resume();
	}

	/* ---- notes ---- */
	playNote({ midi, velocity, channel = 0 } = {}) {
		this.wake();
		midi = Number(midi);
		if (!this.audioContext || !(midi >= 0 && midi <= 127)) return;
		return this.noteOn(channel || 0, midi, velocity || 100);
	}
	stopNote(note = {}) {
		this.noteOff(note.channel || 0, Number(note.midi));
	}

	noteOn(c, midi, velocity) {
		const ch = this.channel(c);
		const provider = soundRegistry.get(this.soundFor(ch));
		if (!provider?.createVoice) return;
		const key = c + ":" + midi;
		ch.held.delete(key);
		// the same key again: let the old one go
		const old = this.voices.get(key);
		if (old && !provider.drums) this.release(old);
		if (provider.drums && DRUM_CHOKE[midi]) {
			for (const v of this.sounding) if (v._ch === c && v._choke === DRUM_CHOKE[midi]) v.kill?.();
		}
		const ctx = this.audioContext;
		const scientific = Math.floor(midi / 12) - 1;
		const name = MIDI_NOTES_MAP[midi]?.name;
		const note = { midi, velocity, name, octave: scientific, frequency: mtof(midi), channel: c };
		const made = provider.createVoice({
			ctx,
			mainGainNode: ch.gain,
			note,
			adsr: this.adsr,
			utils: { reverb: this.reverb, reverbWetGain: this.reverbWetGain, channel: ch },
		});
		const track = (voice) => {
			if (!voice) return;
			voice._ch = c;
			voice._key = key;
			voice._choke = provider.drums ? DRUM_CHOKE[midi] : null;
			voice._drum = !!provider.drums;
			voice._born = ctx.currentTime;
			this.sounding.push(voice);
			const prev = voice.onended;
			voice.onended = () => {
				prev?.();
				this.forget(voice);
			};
			this.steal();
		};
		if (made && typeof made.then === "function") {
			// older sounds build their voice asynchronously: the key may be up by then
			const pending = { _pending: true, _ch: c, stop() {}, kill() {} };
			this.voices.set(key, pending);
			made.then((voice) => {
				if (!voice) return;
				track(voice);
				if (this.voices.get(key) === pending) this.voices.set(key, voice);
				else this.release(voice);
				if (pending._released) this.noteOff(c, midi);
			});
			return pending;
		}
		this.voices.set(key, made);
		track(made);
		return made;
	}
	noteOff(c, midi) {
		const key = c + ":" + midi;
		const voice = this.voices.get(key);
		if (!voice) return;
		if (voice._pending) {
			voice._released = true;
			return;
		}
		if (voice._drum) return; // drums ring out
		const ch = this.channel(c);
		if (ch.sustain) {
			ch.held.add(key);
			return;
		}
		this.voices.delete(key);
		this.release(voice);
	}
	release(voice) {
		if (voice._released) return;
		voice._released = true;
		for (const [k, v] of this.voices) if (v === voice) this.voices.delete(k);
		try {
			voice.stop(this.audioContext.currentTime);
		} catch (e) {}
		// old sounds without an end: assume their release is done in a while
		if (voice.end === undefined) setTimeout(() => this.forget(voice), Math.max(this.adsr.release, 400) + 200);
	}
	forget(voice) {
		const i = this.sounding.indexOf(voice);
		if (i >= 0) this.sounding.splice(i, 1);
		for (const [k, v] of this.voices) if (v === voice) this.voices.delete(k);
	}
	// too many voices: fade the oldest, released ones first
	steal() {
		let over = this.sounding.length - MAX_VOICES;
		if (over <= 0) return;
		const order = [...this.sounding.filter((v) => v._released), ...this.sounding.filter((v) => !v._released)];
		for (const v of order) {
			if (over-- <= 0) break;
			this.kill(v);
		}
	}
	kill(voice) {
		voice._released = true;
		try {
			voice.kill ? voice.kill(this.audioContext.currentTime) : voice.stop(this.audioContext.currentTime);
		} catch (e) {}
		this.forget(voice);
	}

	/* ---- pedal ---- */
	sustainOn(c = 0) {
		this.channel(c).sustain = true;
	}
	sustainOff(c = 0) {
		const ch = this.channel(c);
		ch.sustain = false;
		for (const key of ch.held) {
			const v = this.voices.get(key);
			this.voices.delete(key);
			if (v) this.release(v);
		}
		ch.held.clear();
	}

	/** cut every voice (or one channel's), held ones too; a short fade, no click */
	allNotesOff(c = null) {
		for (const v of [...this.sounding]) if (c === null || v._ch === c) this.kill(v);
		for (const [k, v] of this.voices) if (c === null || v._ch === c) (v._pending ? (v._released = true) : null, this.voices.delete(k));
		for (const ch of this.channels) if (ch && (c === null || ch.n === c)) ch.held.clear();
	}

	/* ---- raw MIDI ---- */
	midiMessage(data) {
		if (!data || data.length < 1 || !this.audioContext) return;
		this.wake();
		const status = data[0] & 0xf0;
		const c = data[0] & 0x0f;
		const d1 = data[1] ?? 0;
		const d2 = data[2] ?? 0;
		if (status === NOTE_ON && d2 > 0) return this.noteOn(c, d1, d2);
		if (status === NOTE_ON || status === NOTE_OFF) return this.noteOff(c, d1);
		if (status === PROGRAM) return this.programChange(c, d1);
		if (status === CC) return this.controlChange(c, d1, d2);
		if (status === BEND) return this.pitchBend(c, (d2 << 7) | d1);
	}
	programChange(c, program) {
		const ch = this.channel(c);
		ch.program = program & 127;
		if (c === 0) this.setSound(gmSoundId(ch.program));
	}
	/** value: 0..16383, 8192 is the middle */
	pitchBend(c, value) {
		const ch = this.channel(c);
		const cents = ((value - 8192) / 8192) * ch.bendRange * 100;
		ch.bendCents = cents;
		const t = this.audioContext.currentTime;
		for (const { param, base } of ch.targets) param.setTargetAtTime(base + cents, t, 0.005);
	}
	controlChange(c, cc, value) {
		const ch = this.channel(c);
		const t = this.audioContext.currentTime;
		switch (cc) {
			case 1: {
				// modulation wheel: vibrato on the whole channel
				if (!ch.mod && value > 0) {
					ch.modLfo = this.audioContext.createOscillator();
					ch.modLfo.frequency.value = 5.5;
					ch.mod = this.audioContext.createGain();
					ch.mod.gain.value = 0;
					ch.modLfo.connect(ch.mod);
					ch.modLfo.start();
					for (const { param } of ch.targets) ch.mod.connect(param);
				}
				ch.mod?.gain.setTargetAtTime((value / 127) * 50, t, 0.02);
				break;
			}
			case 6: // data entry: RPN 0 is the bend range in semitones
				if (ch.rpn[0] === 0 && ch.rpn[1] === 0) ch.bendRange = value;
				break;
			case 7:
				ch.volume = value;
				this.applyLevel(ch);
				break;
			case 10:
				ch.pan.pan.setTargetAtTime(Math.max(-1, (value - 64) / 63), t, 0.01);
				break;
			case 11:
				ch.expression = value;
				this.applyLevel(ch);
				break;
			case 64:
				value >= 64 ? this.sustainOn(c) : this.sustainOff(c);
				break;
			case 91:
				this.setReverb(ch, value);
				if (c === 0) setDeviceParam("reverb", "amount", valueFromMidi(REVERB.params[0], value), { source: "midi" });
				break;
			case 100:
				ch.rpn[1] = value;
				break;
			case 101:
				ch.rpn[0] = value;
				break;
			case 120:
			case 123:
				this.allNotesOff(c);
				break;
			case 121:
				ch.expression = 127;
				this.applyLevel(ch);
				this.sustainOff(c);
				this.pitchBend(c, 8192);
				if (ch.mod) {
					ch.modLfo.stop(t + 0.05);
					ch.mod.gain.setTargetAtTime(0, t, 0.01);
					const mod = ch.mod;
					ch.modLfo.onended = () => mod.disconnect();
					ch.mod = ch.modLfo = null;
				}
				ch.rpn = [127, 127];
				break;
		}
	}

	onADSR({ target }) {
		this.adsr[target.name] = Number(target.value);
	}

	/* ---- the settings: a sound picker, grouped by family, and the envelope for the older sounds ---- */
	render() {
		this.appendChild(this.createSoundSelect());
		this.appendChild(this.createADSRInput());
	}
	createSoundSelect() {
		const $select = document.createElement("select");
		$select.name = "sound";
		$select.setAttribute("aria-label", ui("sound"));
		const groups = new Map();
		const group = (label) => {
			if (!groups.has(label)) {
				const g = document.createElement("optgroup");
				g.label = label;
				groups.set(label, g);
			}
			return groups.get(label);
		};
		group("Sounds").dataset.own = "";
		groups.get("Sounds").label = ui("sounds");
		GM_FAMILIES.forEach((f) => group(f.name));
		for (const p of soundRegistry.list()) {
			const option = document.createElement("option");
			option.value = p.id;
			option.text = Number.isInteger(p.program) ? `${p.program + 1}. ${p.label}` : p.label || p.id;
			group(p.gm ? p.familyName : "Sounds").append(option);
		}
		for (const g of groups.values()) if (g.children.length) $select.append(g);
		$select.value = this.selectedSoundId;
		$select.addEventListener("change", (e) => this.setSound(e.target.value, { save: true }));
		return $select;
	}
	/* (ADSR) https://en.wikipedia.org/wiki/Envelope_(music) */
	createADSRInput() {
		const $form = document.createElement("form");
		$form.addEventListener("submit", (e) => e.preventDefault());
		for (const param of Object.keys(this.adsr)) {
			const $fieldset = document.createElement("fieldset");
			const $label = document.createElement("label");
			$label.textContent = `${param.charAt(0).toUpperCase() + param.slice(1)}: `;
			const $input = document.createElement("input");
			$input.type = "number";
			$input.name = param;
			$input.min = 0;
			$input.value = this.adsr[param];
			$input.addEventListener("change", this.onADSR.bind(this));
			$label.appendChild($input);
			$fieldset.appendChild($label);
			$form.appendChild($fieldset);
		}
		return $form;
	}
}
