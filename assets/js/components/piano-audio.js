import { noteTable } from "../config.js";
import { Synth, AudioSynth, AudioSynthInstrument } from "../libs/audiosynth.js";

class PianoAudio extends HTMLElement {
	get waveforms() {
		return ["triangle", "square", "sine", "sawtooth"];
	}

	connectedCallback() {
		const INITIAL_VOLUME = 0.1337;

		this.audioContext = new (window.AudioContext ||
			window.webkitAudioContext)();
		this.oscList = [];
		this.noteTable = noteTable;
		this.oscillatorType = this.waveforms[0];

		this.mainGainNode = this.audioContext.createGain();
		this.mainGainNode.connect(this.audioContext.destination);
		this.mainGainNode.gain.value = INITIAL_VOLUME;

		Synth instanceof AudioSynth; // true

		var testInstance = new AudioSynth();
		testInstance instanceof AudioSynth; // true

		testInstance === Synth; // true

		Synth.setVolume(INITIAL_VOLUME);
		const piano = Synth.createInstrument("piano");
		const organ = Synth.createInstrument("organ");
		const acoustic = Synth.createInstrument("acoustic");
		const edm = Synth.createInstrument("edm");

		this.audioSynthInstruments = [piano, organ, acoustic, edm];
		this.audioSynthInstrumentNames = this.audioSynthInstruments.map(
			(instru) => instru.name
		);

		// Create the waveform selector
		this.waveformSelector = document.createElement("select");
		[...this.waveforms, ...this.audioSynthInstrumentNames].forEach((type) => {
			let option = document.createElement("option");
			option.value = type;
			option.text = type;
			if (type === "sine") option.selected = true;
			this.waveformSelector.add(option);
		});
		let defaultOption = document.createElement("option");
		defaultOption.text = "sound";
		defaultOption.disabled = true;
		defaultOption.selected = true;
		this.waveformSelector.prepend(defaultOption);
		this.appendChild(this.waveformSelector);

		// Update the oscillator type when the selected option changes
		this.waveformSelector.addEventListener("change", (event) => {
			const { value } = event.target;
			this.oscillatorType = value;
		});
	}

	playNote(event) {
		const { octave = "3", note = "C" } = event;

		if (this.waveforms.includes(this.oscillatorType)) {
			/* give default values, because if we want a note to be played, once should! */
			const octaveData = this.noteTable[octave];
			if (!octaveData) return;
			const noteFrequence = octaveData[note];
			if (noteFrequence) {
				this.playTone(noteFrequence);
			} else {
				console.log("unkown note frquence", event, this.noteTable);
			}
		}
		if (this.audioSynthInstrumentNames.includes(this.oscillatorType)) {
			const instrumentIndex = this.audioSynthInstrumentNames.indexOf(
				this.oscillatorType
			);
			const instrument = this.audioSynthInstruments[instrumentIndex];
			instrument.play(note, octave, 2);
		}
	}

	playTone(freq) {
		let osc = this.audioContext.createOscillator();
		osc.type = this.oscillatorType;
		osc.frequency.value = freq;
		osc.connect(this.mainGainNode);
		osc.start();
		setTimeout(() => {
			osc.stop();
		}, 200);

		return osc;
	}
}

customElements.define("piano-audio", PianoAudio);

export default PianoAudio;
