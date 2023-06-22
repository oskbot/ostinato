const DEFAULT_STEP = {
	active: false,
	note: "C",
	octave: 4,
	velocity: 100,
};

export default class MidiStep extends HTMLElement {
	static get observedAttributes() {
		return ["step"];
	}
	get step() {
		return JSON.parse(
			this.getAttribute("step") || JSON.stringify(DEFAULT_STEP)
		);
	}
	set step(newStep) {
		this.setAttribute("step", JSON.stringify(newStep));
	}
	constructor() {
		super();
	}
	connectedCallback() {
		this.step = DEFAULT_STEP;
		this.render();
	}

	handleInputChange(event) {
		const { name, value } = event.target;
		const newStep = { ...this.step, [name]: value };
		this.step = newStep;
		this.dispatchEvent(new CustomEvent("step", { detail: newStep }));
	}

	createInput(name, value, type = "text", min, max) {
		const input = document.createElement("input");
		const label = document.createElement("label");
		label.textContent = `${name[0].toUpperCase()}${name.slice(1)}:`;
		input.setAttribute("name", name);
		input.setAttribute("type", type);
		input.value = value;
		if (min !== undefined) {
			input.setAttribute("min", min);
		}
		if (max !== undefined) {
			input.setAttribute("max", max);
		}
		input.addEventListener("input", this.handleInputChange.bind(this));
		const div = document.createElement("div");
		div.append(label, input);
		return div;
	}

	render() {
		this.innerHTML = "";
		this.appendChild(this.createInput("active", this.step.active, "checkbox"));
		this.appendChild(this.createInput("note", this.step.note));
		this.appendChild(
			this.createInput("octave", this.step.octave, "number", 0, 8)
		);
		this.appendChild(
			this.createInput("velocity", this.step.velocity, "number", 0, 127)
		);
	}
}

customElements.define("midi-step", MidiStep);
