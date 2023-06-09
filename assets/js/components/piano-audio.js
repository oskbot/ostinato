import { noteTable } from "../config.js";

class PianoAudio extends HTMLElement {
	connectedCallback() {
		this.audioContext = new (window.AudioContext ||
			window.webkitAudioContext)();
		this.oscList = [];
		this.mainGainNode = null;
		this.noteTable = noteTable;
		this.oscillatorType = "sine"; // default type

		// Create the waveform selector
		this.waveformSelector = document.createElement("select");
		["sine", "square", "sawtooth", "triangle"].forEach((type) => {
			let option = document.createElement("option");
			option.value = type;
			option.text = type;
			if (type === "sine") option.selected = true;
			this.waveformSelector.add(option);
		});
		this.appendChild(this.waveformSelector);

		// Update the oscillator type when the selected option changes
		this.waveformSelector.addEventListener("change", (event) => {
			this.oscillatorType = event.target.value;
		});
	}

	playNote(event) {
		const { octave, note } = event;
		const noteFrequence = this.noteTable[octave][note];
		this.playTone(noteFrequence);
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
