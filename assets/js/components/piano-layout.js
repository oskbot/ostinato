import PianoAudio from "./piano-audio.js";
import { keyboardTable } from "../config.js";

class PianoLayout extends HTMLElement {
	static get observedAttributes() {
		return [
			"root-octave",
			"octaves",
			"show-octaves",
			"show-notes",
			"convention",
			"keyboard",
			"keyboard-language",
		];
	}
	/* octaves attr */
	set octaves(num) {
		this.setAttribute("octaves", num);
	}
	get octaves() {
		let num;
		try {
			num = Number(this.getAttribute("octaves"));
		} catch (e) {}
		return num;
	}
	/* octaves attr (default 1) */
	set rootOctave(num) {
		this.setAttribute("root-octave", num);
	}
	get rootOctave() {
		let num;
		try {
			num = Number(this.getAttribute("root-octave")) || 1;
		} catch (e) {}
		return num;
	}
	/* show octaves */
	set showOctaves(bool) {
		this.setAttribute("show-octaves", bool.toString());
	}
	get showOctaves() {
		return this.getAttribute("show-octaves") === "true";
	}
	get keyboard() {
		return this.getAttribute("keyboard") === "true";
	}
	get keyboardLanguage() {
		return (
			this.getAttribute("keyboard-language") ||
			navigator.language.toLowerCase() ||
			"en-us"
		);
	}
	/* show octaves */
	set showNotes(bool) {
		this.setAttribute("show-notes", bool.toString());
	}
	get showNotes() {
		return this.getAttribute("show-notes") === "true";
	}
	/* note naming convention notation [english, (neo)latin] */
	set convention(str) {
		this.setAttribute("convention", str);
	}
	get convention() {
		return this.getAttribute("convention");
	}
	/* audio context (makes sound) */
	set audio(bool) {
		this.setAttribute("audio", bool.toString());
	}
	get audio() {
		return this.getAttribute("audio") === "true";
	}

	get keyboardTable() {
		return keyboardTable[this.keyboardLanguage];
	}

	/* when an attribute changed */
	attributeChangedCallback(attrName, oldVal, newVal) {
		this.render();
	}

	constructor() {
		super();
		this.setAttribute("tabindex", "0");
	}

	connectedCallback() {
		if (this.audio) {
			this.addEventListener("notePlay", this.handleNotePlay.bind(this));
		}
		if (this.keyboard) {
			this.addEventListener("keydown", this.handleKeydown.bind(this));
		}
		this.render();
	}

	handleKeydown(event) {
		console.log("Keydown event:", event); // Add logging here
		const key = event.key;
		const note = this.keyboardTable[key];
		if (note) {
			this.playNoteFromKey(note);
		} else if (key === "ArrowLeft" || key === "ArrowRight") {
			this.shiftOctaves(event);
		} else if (key === "ArrowUp" || key === "ArrowDown") {
			this.moveRootOctave(event);
		}
	}

	createOctaveElement(index) {
		const $octave = document.createElement("piano-octave");
		$octave.setAttribute("index", index + this.rootOctave);
		this.showOctaves && $octave.setAttribute("show-info", true);
		this.showNotes && $octave.setAttribute("show-notes", true);
		this.convention && $octave.setAttribute("convention", this.convention);
		return $octave;
	}

	createAudioElement() {
		const $audio = document.createElement("piano-audio");
		return $audio;
	}

	playNoteFromKey(noteKeyData) {
		const { note, octave } = noteKeyData;
		const $audio = this.querySelector("piano-audio");
		$audio.playNote({
			note,
			octave: this.rootOctave + octave,
		});
	}

	shiftOctaves(event) {
		if (event.key === "ArrowLeft") {
			this.octaves = Math.max(1, this.octaves - 1); // lower limit (you can change it)
			this.render();
		} else if (event.key === "ArrowRight") {
			this.octaves++; // upper limit (you can change it)
			this.render();
		}
	}

	moveRootOctave(event) {
		if (event.key === "ArrowDown") {
			this.rootOctave = Math.max(0, this.rootOctave - 1); // lower limit (you can change it)
			this.render();
		} else if (event.key === "ArrowUp") {
			this.rootOctave++; // upper limit (you can change it)
			this.render();
		}
	}

	/* playing a note (click) */
	handleNotePlay(event) {
		const $audio = this.querySelector("piano-audio");
		$audio.playNote(event.detail);
		this.focus();
	}

	/* render the component */
	render() {
		this.innerHTML = "";
		Array(this.octaves)
			.fill(0)
			.forEach((_, index) => {
				const $octave = this.createOctaveElement(index);
				this.append($octave);
			});
		if (this.audio) {
			const $audio = this.createAudioElement();
			this.append($audio);
		}
	}
}

customElements.define("piano-layout", PianoLayout);

export default PianoLayout;
