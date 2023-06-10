import { noteTable } from "../config.js";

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
		this.waveforms.forEach((type) => {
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
			this.oscillatorType = event.target.value;
		});
	}

	playNote(event) {
		/* give default values, because if we want a note to be played, once should! */
		const { octave = "3", note = "C" } = event;
		const octaveData = this.noteTable[octave];
		if (!octaveData) return;
		const noteFrequence = octaveData[note];
		if (noteFrequence) {
			this.playTone(noteFrequence);
		} else {
			console.log("unkown note frquence", event, this.noteTable);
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
