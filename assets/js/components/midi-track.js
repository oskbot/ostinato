const DEFAULT_CLIP = {
	lengthInBeats: 4,
	notes: [],
};

const DEFAULT_TRACK = {
	instrument: "",
	clip: DEFAULT_CLIP,
};

export default class MidiTrack extends HTMLElement {
	static get observedAttributes() {
		return ["track"];
	}

	get track() {
		try {
			return JSON.parse(this.getAttribute("track"));
		} catch (e) {
			return {
				instrument: "",
				clip: { lengthInBeats: 0, notes: [] },
			};
		}
	}

	set track(newTrack) {
		this.setAttribute("track", JSON.stringify(newTrack));
	}

	constructor() {
		super();
	}

	connectedCallback() {
		this.render();
	}

	onNoteChange(event) {
		const { detail: newNote } = event;
		const index = event.target.getAttribute("index");
		const updatedTrack = { ...this.track };
		updatedTrack.clip.notes[index] = newNote;
		this.track = updatedTrack;
		this.dispatchEvent(new CustomEvent("trackChange", { detail: this.track }));
	}

	onDelete(event) {
		const index = event.target.getAttribute("index");
		this.dispatchEvent(new CustomEvent("delete", { detail: { index } }));
	}

	render() {
		this.innerHTML = ``;
		const $notes = this.createNotes();
		$notes.forEach(($note) => {
			this.append($note);
		});
	}

	createNotes() {
		return this.track.clip.notes.map(this.createNote.bind(this));
	}

	createNote(note, index) {
		const $note = this.createNewMidiNoteElement(note, index);
		return $note;
	}

	createNewMidiNoteElement(note, index) {
		const $note = document.createElement("midi-note");
		$note.note = note;
		$note.setAttribute("index", index);
		$note.addEventListener("note", this.onNoteChange.bind(this));
		return $note;
	}
}

customElements.define("midi-track", MidiTrack);
