import { noteTable } from "../config.js";
import { MIDI_NOTES_MAP } from "../midi-gm.js";
import { soundRegistry } from "../sound-registry.js";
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
import { Synth } from "../../libs/audiosynth.js";

export default class PianoAudio extends HTMLElement {
	get MAX_GAIN() {
		return 0.5;
	}

	get sustainPedalActive() {
		return Object.keys(this.heldMidiNotes).length > 0;
	}

	constructor() {
		super();
		this.midiNotes = {};
		this.heldMidiNotes = {};
		this.voices = {}; // active voices by midi
		this.adsr = {
			attack: 10,
			decay: 400,
			sustain: 600,
			release: 300,
		};

		// Selected sound id from the registry
		this.selectedSoundId = null;
	}

	connectedCallback() {
		const INITIAL_VOLUME = 0.2;

		this.audioContext = new (window.AudioContext ||
			window.webkitAudioContext)();
		this.noteTable = noteTable;

		// Register built-in synths
		registerWaveSine();
		registerWaveSquare();
		registerWaveTriangle();
		registerWaveSawtooth();
		registerAudioSynthPiano();
		registerAudioSynthOrgan();
		registerAudioSynthOrgan2();
		registerAudioSynthAcoustic();
		registerAudioSynthEdm();
		registerPianoSynth();
		registerFmEpiano();
		registerPad();
		registerBell();
		registerChipLead();

		// Default sound: Piano (synth)
		this.selectedSoundId = "piano-synth";

		this.mainGainNode = this.audioContext.createGain();
		this.mainGainNode.connect(this.audioContext.destination);
		this.mainGainNode.gain.value = INITIAL_VOLUME;
		Synth.setVolume(INITIAL_VOLUME);

		// Create a lightweight global reverb (generated impulse)
		this.setupReverb();

		this.render();
	}

	setupReverb() {
		const ctx = this.audioContext;
		const seconds = 1.2;
		const sampleRate = ctx.sampleRate;
		const length = Math.floor(sampleRate * seconds);
		const impulse = ctx.createBuffer(2, length, sampleRate);
		for (let c = 0; c < 2; c++) {
			const data = impulse.getChannelData(c);
			for (let i = 0; i < length; i++) {
				// simple exponential decay noise IR
				const t = i / length;
				data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.0);
			}
		}
		this.reverb = ctx.createConvolver();
		this.reverb.buffer = impulse;
		this.reverbWetGain = ctx.createGain();
		this.reverbWetGain.gain.value = 0.12;
		this.reverb.connect(this.reverbWetGain);
		this.reverbWetGain.connect(this.mainGainNode);
	}

	getMidiNoteInfo(midiNote) {
		return MIDI_NOTES_MAP[midiNote];
	}

	sustainOn() {
		console.log("audio sustain on");
		this.heldMidiNotes = { ...this.midiNotes };
		console.log(this.heldMidiNotes);
	}
	sustainOff() {
		console.log("audio sustain off");
		Object.keys(this.heldMidiNotes).forEach((note) => {
			this.stopNote({ midi: note });
		});
		this.heldMidiNotes = {};
	}

	async playNote({ octave, name, midi, velocity }) {
		const { sustain } = this.adsr;
		const provider = soundRegistry.get(this.selectedSoundId);

		// Common frequency lookup for synth providers
		let noteFrequence = null;
		const octaveData = this.noteTable[octave];
		if (octaveData) noteFrequence = octaveData[name];
		if (provider && typeof provider.createVoice === "function") {
			const voice = await provider.createVoice({
				ctx: this.audioContext,
				mainGainNode: this.mainGainNode,
				note: { name, octave, midi, velocity, frequency: noteFrequence },
				adsr: this.adsr,
				utils: { reverb: this.reverb, reverbWetGain: this.reverbWetGain },
			});
			this.voices[midi] = voice;
		}
		this.midiNotes[midi] = true;
		if (this.sustainPedalActive) {
			this.heldMidiNotes[midi] = true;
		}
	}

	stopNote(note) {
		if (!note.octave || !note.name) {
			note = this.getMidiNoteInfo(note.midi);
		}
		if (this.heldMidiNotes[note.midi]) return;

		const voice = this.voices[note.midi];
		if (voice && typeof voice.stop === "function") {
			voice.stop(this.audioContext.currentTime);
		}
		delete this.voices[note.midi];
		if (this.heldMidiNotes[note.midi]) {
			delete this.heldMidiNotes[note.midi];
			return;
		}
		delete this.midiNotes[note.midi];
	}

	// Voice stopping is handled in stopNote via provider voice.stop
	playOscillatorVoice({ waveform, frequency, midi, velocity }) {
		const ctx = this.audioContext;
		const chain = this.createVoiceChain({ midi, velocity });
		const osc = ctx.createOscillator();
		osc.type = waveform || "sine";
		osc.frequency.value = frequency;
		osc.connect(chain.input);
		osc.start();
		return { osc, chain };
	}

	async playInstrument({ name, octave, midi, velocity }) {
		const { attack, decay, sustain, release } = this.adsr;
		const instrumentIndex = this.audioSynthInstrumentNames.indexOf(
			this.selectedSoundId,
		);
		const instrument = this.audioSynthInstruments[instrumentIndex];

		// Generate a base64 audio file with the instrument
		const audioData = instrument.play(name, octave, release / 1000);

		// Convert the base64 audio file to an array buffer
		const response = await fetch(audioData);
		const arrayBuffer = await response.arrayBuffer();

		// Decode the array buffer into an audio buffer
		const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

		// Create an audio buffer source node
		const source = this.audioContext.createBufferSource();
		source.buffer = audioBuffer;
		const chain = this.createVoiceChain({ midi, velocity: velocity || 100 });
		source.connect(chain.input);
		source.start();
		this.audioOscillators[midi] = { source, chain };
	}

	onADSR({ target }) {
		const { name, value } = target;
		this.adsr[name] = Number(value);
	}

	render() {
		// Create the sound selector (waveforms + instruments from registry)
		const $soundSelector = this.createSoundSelect();
		this.appendChild($soundSelector);

		// Create the ADSR input elements
		const $adsrInputs = this.createADSRInput();
		this.appendChild($adsrInputs);
	}

	createSoundSelect() {
		const $select = document.createElement("select");
		// Populate from registry
		soundRegistry.list().forEach((provider) => {
			const option = document.createElement("option");
			option.value = provider.id;
			option.text = provider.label || provider.id;
			if (provider.id === this.selectedSoundId) option.selected = true;
			$select.add(option);
		});
		const defaultOption = document.createElement("option");
		defaultOption.text = "sound";
		defaultOption.disabled = true;
		defaultOption.selected = false;
		$select.prepend(defaultOption);

		// Update the selected sound when the option changes
		$select.addEventListener("change", (event) => {
			const { value } = event.target;
			this.selectedSoundId = value;
		});
		return $select;
	}

	/* (ADSR) https://en.wikipedia.org/wiki/Envelope_(music) */
	createADSRInput() {
		const adsrContainer = document.createElement("form");
		adsrContainer.addEventListener("submit", (e) => e.preventDefault());
		const adsrParams = Object.keys(this.adsr);
		adsrParams.forEach((param) => {
			const paramContainer = document.createElement("fieldset");
			const label = document.createElement("label");
			label.for = param;
			label.textContent = `${param.charAt(0).toUpperCase() + param.slice(1)}: `;

			const input = document.createElement("input");
			input.type = "number";
			input.name = param;
			input.min = 0;
			input.value = this.adsr[param];

			input.addEventListener("change", this.onADSR.bind(this));

			label.appendChild(input);
			paramContainer.appendChild(label);
			adsrContainer.appendChild(paramContainer);
		});

		return adsrContainer;
	}
}
