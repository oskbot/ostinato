import { noteTable, midiNotesMap } from "../config.js";
import { Synth, AudioSynth, AudioSynthInstrument } from "../libs/audiosynth.js";

class PianoAudio extends HTMLElement {
	get waveforms() {
		return ["triangle", "square", "sine", "sawtooth"];
	}

	get adsr() {
		/* https://en.wikipedia.org/wiki/Envelope_(music)
			 While attack, decay, and release refer to time,
			 sustain refers to level (volume)
		 */
		return {
			attack: 0,
			decay: 200,
			sustain: 100,
			release: 0,
		};
	}

	constructor() {
		super();
		this.midiNotes = {};
		this.midiOscillators = {};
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
		Synth.setVolume(INITIAL_VOLUME);

		const piano = Synth.createInstrument("piano");
		const organ = Synth.createInstrument("organ");
		const acoustic = Synth.createInstrument("acoustic");
		const edm = Synth.createInstrument("edm");

		this.audioSynthInstruments = [piano, organ, acoustic, edm];
		this.audioSynthInstrumentNames = this.audioSynthInstruments.map(
			(instru) => instru.name
		);
		this.render();
	}

	getMidiNoteInfo(midiNote) {
		return midiNotesMap[midiNote];
	}

	playNote(event) {
		/* give default values, we want a note to be played to get tone  */
		const { octave = "3", note = "C", midi } = event;
		if (this.waveforms.includes(this.oscillatorType)) {
			const octaveData = this.noteTable[octave];
			if (!octaveData) return;
			const noteFrequence = octaveData[note];
			if (noteFrequence) {
				const oscillator = this.playTone(noteFrequence);
				this.midiOscillators[midi] = oscillator;
			}
		}
		if (this.audioSynthInstrumentNames.includes(this.oscillatorType)) {
			const instrumentIndex = this.audioSynthInstrumentNames.indexOf(
				this.oscillatorType
			);
			const instrument = this.audioSynthInstruments[instrumentIndex];
			console.log(this.adsr.decay);
			instrument.play(note, octave, this.adsr.decay);
		}
		this.midiNotes[note.midi] = true;
	}

	stopNote(noteData) {
		let note = noteData;
		if (!noteData.octave || !noteData.note) {
			note = this.getMidiNoteInfo(noteData.midi);
			console.log("audio stop note", note);
		}
		if (this.waveforms.includes(this.oscillatorType)) {
			this.stopOscillator(note);
		}
		if (this.audioSynthInstrumentNames.includes(this.oscillatorType)) {
			console.log(
				"this.audioSynthInstrumentNames",
				this.audioSynthInstrumentNames
			);
			/* for now the AudioSynth instruments don't need to be stopped,
				 as they use "duration" in the instrument.play() wav generation */
		}
	}

	playTone(freq) {
		let osc = this.audioContext.createOscillator();
		osc.type = this.oscillatorType;
		osc.frequency.value = freq;
		osc.connect(this.mainGainNode);
		osc.start();
		return osc;
	}
	stopOscillator({ midi }) {
		const osc = this.midiOscillators[midi];
		if (!osc) return;
		/* osc.disconnect(this.mainGainNode); */
		osc.stop();
		delete this.midiOscillators[midi];
	}

	render() {
		// Create the waveform selector
		const $waveformSelector = this.createWaveformSelect();
		this.appendChild($waveformSelector);
	}

	createWaveformSelect() {
		const $select = document.createElement("select");
		[...this.waveforms, ...this.audioSynthInstrumentNames].forEach((type) => {
			let option = document.createElement("option");
			option.value = type;
			option.text = type;
			if (type === "sine") option.selected = true;
			$select.add(option);
		});
		let defaultOption = document.createElement("option");
		defaultOption.text = "sound";
		defaultOption.disabled = true;
		defaultOption.selected = true;
		$select.prepend(defaultOption);

		// Update the oscillator type when the selected option changes
		$select.addEventListener("change", (event) => {
			const { value } = event.target;
			this.oscillatorType = value;
		});
		return $select;
	}

	/* (ADSR) https://en.wikipedia.org/wiki/Envelope_(music) */
	createInputDecay() {
		if (!this.midi || !this.midi.outputs) return;
		const rootText = "midi-in";
		const $inputSelector = document.createElement("select");
		this.midi.inputs.forEach((input) => {
			let $option = document.createElement("option");
			$option.value = input.id;
			$option.text = `${input.name}@${rootText}`;
			$inputSelector.append($option);
		});
		const $defaultOption = document.createElement("option");
		$defaultOption.text = rootText;
		$defaultOption.disabled = true;
		$defaultOption.selected = true;
		$inputSelector.prepend($defaultOption);
		$inputSelector.addEventListener("change", (event) => {
			const { value } = event.target;
			this.midiInput = this.midi.inputs.get(value);
			this.midiInput.addEventListener(
				"onmessage",
				this.onMidimessage.bind(this)
			);
		});
		return $inputSelector;
	}
}

customElements.define("piano-audio", PianoAudio);

export default PianoAudio;
