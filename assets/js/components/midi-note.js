const DEFAULT_NOTE = {
	midi: 46,
	startInBeats: 3.5,
	durationInBeats: 0.25,
};

export default class MidiNote extends HTMLElement {
	static get observedAttributes() {
		return ["note"];
	}

	get note() {
		try {
			return JSON.parse(this.getAttribute("note"));
		} catch (e) {
			return DEFAULT_NOTE;
		}
	}

	set note(newNote) {
		this.setAttribute("note", JSON.stringify(newNote));
	}

	constructor() {
		super();
	}

	connectedCallback() {
		this.render();
	}

	handleInputChange(event) {
		const { name, value } = event.target;
		const newNote = { ...this.note, [name]: value };
		this.note = newNote;
		this.dispatchEvent(new CustomEvent("note", { detail: newNote }));
	}

	render() {
		this.innerHTML = "";
		const $noteForm = this.createNoteElement();
		this.append($noteForm);
	}

	createInput(name, value, type = "text", min, max) {
		const $input = document.createElement("input");
		const $label = document.createElement("label");
		$label.textContent = `${name[0].toUpperCase()}${name.slice(1)}:`;
		$input.setAttribute("name", name);
		$input.setAttribute("type", type);
		$input.value = value;
		if (min !== undefined) {
			$input.setAttribute("min", min);
		}
		if (max !== undefined) {
			$input.setAttribute("max", max);
		}
		if (type === "number") {
			$input.setAttribute("step", "1");
		}
		$input.addEventListener("input", this.handleInputChange.bind(this));
		const $fieldset = document.createElement("fieldset");
		$fieldset.append($label, $input);
		return $fieldset;
	}

	createNoteElement() {
		const $noteForm = document.createElement("form");
		$noteForm.addEventListener("submit", (e) => e.preventDefault());
		$noteForm.appendChild(
			this.createInput("midi", this.note.midi, "number", 0, 127)
		);
		$noteForm.appendChild(
			this.createInput("startInBeats", this.note.startInBeats, "number", 0)
		);
		$noteForm.appendChild(
			this.createInput(
				"durationInBeats",
				this.note.durationInBeats,
				"number",
				0
			)
		);
		$noteForm.appendChild(
			this.createInput("velocity", this.note.velocity, "number", 0, 1)
		);
		return $noteForm;
	}
}

customElements.define("midi-note", MidiNote);
