import { noteTable } from "../config.js";
import { Synth, AudioSynth, AudioSynthInstrument } from "../libs/audiosynth.js";

const piano = Synth.createInstrument("piano");
const organ = Synth.createInstrument("organ");
const acoustic = Synth.createInstrument("acoustic");
const edm = Synth.createInstrument("edm");

const audioSynthInstruments = [piano, organ, acoustic, edm];
const audioSynthInstrumentNames = audioSynthInstruments.map(
	(instru) => instru.name
);

class PianoAudio extends HTMLElement {
	get waveforms() {
		return ["triangle", "square", "sine", "sawtooth"];
	}
	connectedCallback() {
		this.audioContext = new (window.AudioContext ||
			window.webkitAudioContext)();
		this.oscList = [];
		this.mainGainNode = null;
		this.noteTable = noteTable;
		this.oscillatorType = this.waveforms[0];

		// Create the waveform selector
		this.waveformSelector = document.createElement("select");
		[...this.waveforms, ...audioSynthInstrumentNames].forEach((type) => {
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
		if (audioSynthInstrumentNames.includes(this.oscillatorType)) {
			const instrumentIndex = audioSynthInstrumentNames.indexOf(
				this.oscillatorType
			);
			const instrument = audioSynthInstruments[instrumentIndex];
			instrument.play(note, octave, 2);
		}
	}

	playTone(freq) {
		let osc = this.audioContext.createOscillator();

		osc.type = this.oscillatorType;
		osc.frequency.value = freq;

		const mainGainNode = this.audioContext.createGain();
		mainGainNode.connect(this.audioContext.destination);
		mainGainNode.gain.value = "1"; // to 100?

		osc.connect(mainGainNode);
		osc.start();
		setTimeout(() => {
			osc.stop();
		}, 200);

		return osc;
	}
}

customElements.define("piano-audio", PianoAudio);

export default PianoAudio;
