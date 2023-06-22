import MidiSequence from "./midi-sequence.js";
import MidiStep from "./midi-step.js";

const DEFAULT_BPM = 60;
const CLOCK_RESOLUTION = 24;
const INITIAL_SEQUENCE_INDEX = 0;
const BPM_MIN = 1;
const BPM_MAX = 240;
const BPM_STEP = 1;
const DEFAULT_SEQUENCES = [];

export default class MidiSequencer extends HTMLElement {
	static get observedAttributes() {
		return ["bpm", "is-playing", "sequences", "currentStep"];
	}
	set bpm(val) {
		val = Number(val);
		if (!isNaN(val) && val >= BPM_MIN && val <= BPM_MAX) {
			this.setAttribute("bpm", val);
		} else {
			this.setAttribute("bpm", DEFAULT_BPM);
		}
	}
	get bpm() {
		let num = Number(this.getAttribute("bpm"));
		return isNaN(num) ? DEFAULT_BPM : num;
	}
	set sequences(val) {
		this.setAttribute("sequences", JSON.stringify(val));
	}
	get sequences() {
		return JSON.parse(this.getAttribute("sequences")) || DEFAULT_SEQUENCES;
	}
	set currentStep(val) {
		this.setAttribute("currentStep", val);
	}
	get currentStep() {
		return Number(this.getAttribute("currentStep")) || 0;
	}
	get isPlaying() {
		return this.getAttribute("is-playing") === "true";
	}
	set isPlaying(bool) {
		if (bool) {
			this.setAttribute("is-playing", "true");
		} else {
			this.removeAttribute("is-playing");
		}
	}

	attributeChangedCallback(attrName, oldVal, newVal) {
		if (attrName === "bpm" && this.isPlaying) {
			this.stopClock();
			this.startClock();
		}
		if (attrName === "is-playing") {
			if (newVal === "true") {
				this.startClock();
			} else {
				this.stopClock();
			}
		}
		this.render();
	}

	constructor() {
		super();
		this.isPlaying = false;
		this.clockInterval = null;
		this.clockResolution = CLOCK_RESOLUTION;
		this.currentSequenceIndex = INITIAL_SEQUENCE_INDEX;
		this.history = [];
		this.bpm = DEFAULT_BPM;
		this.sequences = [
			{
				steps: Array(4)
					.fill()
					.map(() => ({ active: true, note: "C", octave: 4, velocity: 100 })),
			},
		];
	}

	connectedCallback() {
		this.render();
	}

	togglePlayback() {
		this.isPlaying = !this.isPlaying;
		if (this.isPlaying) {
			this.currentStep = 0;
			this.startClock();
		} else {
			this.stopClock();
		}
	}

	toggleStep(sequenceIndex, stepIndex) {
		const step = this.sequences[sequenceIndex].steps[stepIndex];
		const newStep = { ...step, active: !step.active };

		this.sequences = this.sequences.map((sequence, i) =>
			sequenceIndex === i
				? {
						...sequence,
						steps: sequence.steps.map((s, j) =>
							stepIndex === j ? newStep : s
						),
				  }
				: sequence
		);
	}
	// rest of your code...
	advanceStep() {
		this.sendNote();
		this.currentStep =
			(this.currentStep + 1) %
			this.sequences[this.currentSequenceIndex].steps.length;
	}

	sendNote() {
		const sequence = this.sequences[this.currentSequenceIndex];
		const step = sequence.steps[this.currentStep];

		if (step.active) {
			console.log(
				`Sending note ${step.note} in octave ${step.octave} with velocity ${step.velocity}`
			);
		}
	}

	startClock() {
		const intervalDuration = (60 / this.bpm / this.clockResolution) * 1000;
		this.clockInterval = setInterval(
			() => this.advanceStep(),
			intervalDuration
		);
	}

	stopClock() {
		clearInterval(this.clockInterval);
	}
	onPlay(event) {
		this.togglePlayback();
	}
	onSubmit(event) {
		event.preventDefault();
		console.log("submit sequencer menu", event);
	}
	onInput({ target }) {
		const { name, value } = target;
		if (name === "bpm") {
			this[name] = value;
		}
	}

	render() {
		this.innerHTML = ``;
		const menu = this.createMenu();
		const sequences = this.createSequences();
		this.append(menu);
		this.append(sequences);
	}
	createMenu() {
		const $menu = document.createElement("form");
		$menu.addEventListener("submit", this.onSubmit.bind(this));

		const $playBtn = document.createElement("button");
		$playBtn.innerText = "Play";
		$playBtn.addEventListener("click", this.onPlay.bind(this));

		const $bpmInput = document.createElement("input");
		$bpmInput.setAttribute("name", "bpm");
		$bpmInput.setAttribute("type", "number");
		$bpmInput.setAttribute("step", BPM_STEP);
		$bpmInput.setAttribute("min", BPM_MIN);
		$bpmInput.setAttribute("max", BPM_MAX);
		$bpmInput.value = this.bpm;
		$bpmInput.addEventListener("change", this.onInput.bind(this));

		$menu.append($playBtn);
		$menu.append($bpmInput);
		return $menu;
	}
	createSequences() {
		const $sequences = document.createElement("sequencer-sequences");
		this.sequences.map(this.createSequence).forEach(($sequence) => {
			$sequences.append($sequence);
		});
		return $sequences;
	}
	createSequence(sequence, index) {
		const $sequence = document.createElement("midi-sequence");
		$sequence.setAttribute("sequence", JSON.stringify(sequence));
		$sequence.setAttribute("index", index);
		return $sequence;
	}
}

customElements.define("midi-sequencer", MidiSequencer);
