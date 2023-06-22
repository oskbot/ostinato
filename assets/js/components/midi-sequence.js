const DEFAULT_SEQUENCE = {
	steps: [],
};

export default class MidiSequence extends HTMLElement {
	static get observedAttributes() {
		return ["sequence"];
	}
	get sequence() {
		try {
			return JSON.parse(this.getAttribute("sequence"));
		} catch (e) {
			return DEFAULT_SEQUENCE;
		}
	}
	constructor() {
		super();
		this.steps = [];
	}
	attributeChangedCallback() {
		this.render();
	}
	handleStepChange(event) {
		const { index, newStep } = event.detail;
		this.sequence.steps[index] = newStep;
		this.setAttribute("sequence", JSON.stringify(this.sequence));
	}
	connectedCallback() {
		this.render();
	}
	disconnectedCallback() {
		this.steps.forEach((step) => {
			step.removeEventListener("step", this.handleStepChange.bind(this));
		});
		this.steps = [];
	}
	render() {
		// Clear the element's contents
		while (this.firstChild) {
			this.firstChild.remove();
		}
		this.sequence.steps.forEach((step, index) => {
			this.append(this.createStep(step, index));
		});
	}
	createStep(step, index) {
		const $step = document.createElement("midi-step");
		$step.step = step;
		$step.setAttribute("index", index);
		$step.addEventListener("step", this.handleStepChange.bind(this));
		this.steps[index] = $step;
		return $step;
	}
}

customElements.define("midi-sequence", MidiSequence);
