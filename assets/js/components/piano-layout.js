import { keyboardTable } from "../config.js";

class PianoLayout extends HTMLElement {
	static get observedAttributes() {
		return [
			"root-octave",
			"octaves",
			"show-octaves",
			"show-notes",
			"convention",
			"show-input-keyboard",
			"input-keyboard",
			"input-mouse",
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
			num = Number(this.getAttribute("octaves")) || 1;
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
	get maxOctave() {
		let num;
		try {
			num = Number(this.getAttribute("max-octave")) || 9;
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

	/* user inputs */
	get inputMouse() {
		return this.getAttribute("input-mouse") === "true";
	}
	get inputKeyboard() {
		return this.getAttribute("input-keyboard") === "true";
	}
	get keyboardLanguage() {
		return (
			this.getAttribute("keyboard-language") ||
			navigator.language.toLowerCase() ||
			"en-us"
		);
	}
	get showInputKeyboard() {
		return this.getAttribute("show-input-keyboard") === "true";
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

	attributeChangedCallback(attrName, oldVal, newVal) {
		this.render();
	}

	constructor() {
		super();
		this.keyboardTable = keyboardTable[this.keyboardLanguage];
		if (this.inputMouse) {
			this.mouseDown = false;
		}
	}

	connectedCallback() {
		this.setAttribute("tabindex", 0);

		/* first, on focus, we add event listeners for the other ovents */
		if (this.inputKeyboard || this.inputMouse) {
			this.addEventListener("blur", this.handleFocus.bind(this));
			this.addEventListener("focus", this.handleFocus.bind(this));
		}
		this.render();
	}
	disconnectedCallback() {
		if (this.inputKeyboard || this.inputMouse) {
			this.removeEventListeners();
			this.removeEventListener("blur", this.handleFocus.bind(this));
			this.removeEventListener("focus", this.handleFocus.bind(this));
		}
	}

	handleFocus(e) {
		if (e.type === "focus") {
			this.addEventListeners();
			this.setAttribute("input-active", true);
		}
		if (e.type === "blur") {
			this.removeEventListeners();
			this.removeAttribute("input-active");
		}
	}
	addEventListeners() {
		if (this.inputKeyboard) {
			this.addEventListener("keydown", this.handleKeydown.bind(this));
		}
		if (this.inputMouse) {
			this.addEventListener("click", this.handleMouse.bind(this));
			this.addEventListener("mousedown", this.handleMouseDown.bind(this));
			this.addEventListener("mousemove", this.handleMouseMove.bind(this));
			this.addEventListener("mouseup", this.handleMouseUp.bind(this));
			this.addEventListener("mouseleave", this.handleMouseUp.bind(this));
			this.addEventListener("touchstart", this.handleTouchStart.bind(this));
			this.addEventListener("touchmove", this.handleTouchMove.bind(this));
			this.addEventListener("touchend", this.handleTouchEnd.bind(this));
		}
	}
	removeEventListeners() {
		if (this.inputKeyboard) {
			this.removeEventListener("keydown", this.handleKeydown.bind(this));
		}
		if (this.inputMouse) {
			this.removeEventListener("click", this.handleMouse.bind(this));
			this.removeEventListener("mousedown", this.handleMouseDown.bind(this));
			this.removeEventListener("mousemove", this.handleMouseMove.bind(this));
			this.removeEventListener("mouseup", this.handleMouseUp.bind(this));
			this.removeEventListener("mouseleave", this.handleMouseUp.bind(this));
			this.removeEventListener("touchstart", this.handleTouchStart.bind(this));
			this.removeEventListener("touchmove", this.handleTouchMove.bind(this));
			this.removeEventListener("touchend", this.handleTouchEnd.bind(this));
		}
	}

	getDomNoteInfo($note) {
		const attrs = ["octave", "color", "midi", "name"];
		const info = {};
		attrs.forEach((attrName) => {
			const attrVal = $note.getAttribute(attrName);
			if (attrName === "name") {
				info["note"] = attrVal;
			} else if (attrName === "octave") {
				try {
					const attrValAsNum = Number(attrVal);
					info["octave"] = attrValAsNum;
				} catch (e) {}
			} else {
				info[attrName] = attrVal;
			}
		});
		return info;
	}

	getKeyboardNoteInfo(key) {
		/* otherwise we will mutate the keyboardTable object itself */
		const keyInfo = this.keyboardTable[key];
		if (keyInfo) {
			return { ...keyInfo };
		}
	}

	keyIsPianoKey(key) {
		return !!this.keyboardTable[key];
	}

	/* playing a note (click) */
	handleMouse(event) {
		let $pianoNote = this.getNoteDomfromTarget(event.target);
		if (!$pianoNote) return;
		const note = this.getDomNoteInfo($pianoNote);
		this.playNote(note);
	}

	handleKeydown(event) {
		const key = event.key;
		const isPianoKey = this.keyIsPianoKey(key);
		const note = this.getKeyboardNoteInfo(key);
		if (note) {
			event.preventDefault();
			note.octave = note.octave + this.rootOctave;
			this.playNote(note);
		} else if (key === "ArrowLeft" || key === "ArrowRight") {
			this.shiftOctaves(event);
		} else if (key === "ArrowUp" || key === "ArrowDown") {
			this.moveRootOctave(event);
		}
	}

	handleTouchStart(event) {
		this.touchDown = true;
		const $pianoNote = this.getNoteDomfromTarget(event.target);
		if (!$pianoNote) return;
		event.preventDefault();
		const note = this.getDomNoteInfo($pianoNote);
		this.playNote(note);
	}

	handleTouchMove(event) {
		if (this.touchDown) {
			const touch = event.touches[0];
			const targetElement = document.elementFromPoint(
				touch.clientX,
				touch.clientY
			);
			const $pianoNote = this.getNoteDomfromTarget(targetElement);
			if (!$pianoNote) return;
			event.preventDefault();
			const note = this.getDomNoteInfo($pianoNote);
			this.playNote(note);
		}
	}

	handleTouchEnd(event) {
		event.preventDefault();
		this.touchDown = false;
	}

	playNoteUnderTouch(event) {
		const touchedNotes = Array.from(event.touches)
			.map((touch) => {
				const $pianoNote = this.getNoteDomfromTarget(touch);
				if (!$pianoNote) return;
				const note = this.getDomNoteInfo($pianoNote);
				return note;
			})
			.filter((note) => !!note);
		touchedNotes.forEach((note) => this.playNote(note));
	}

	handleMouseDown(event) {
		this.mouseDown = true;
		this.playNoteUnderMouse(event);
	}

	handleMouseMove(event) {
		if (this.mouseDown) {
			this.playNoteUnderMouse(event);
		}
	}

	handleMouseUp(event) {
		this.mouseDown = false;
	}

	playNoteUnderMouse(event) {
		let $note = this.getNoteDomfromTarget(event.target);
		if ($note.getAttribute("is-playing")) {
			/* alternatively, this.mouseDown could store the last note */
			return false;
		}
		if (!$note) return;
		const note = this.getDomNoteInfo($note);
		this.playNote(note);
	}

	getNoteDomfromTarget(target) {
		let $pianoNote;
		if (this.isDomPianoNote(target)) {
			$pianoNote = target;
		} else if (this.isDomPianoNote(target.parentNode)) {
			$pianoNote = target.parentNode;
		}
		return $pianoNote;
	}
	isDomPianoNote($domElement) {
		return $domElement.nodeName === "PIANO-NOTE";
	}

	createOctaveElement(index) {
		const $octave = document.createElement("piano-octave");
		$octave.setAttribute("index", index + this.rootOctave);
		this.showOctaves && $octave.setAttribute("show-info", true);
		this.showNotes && $octave.setAttribute("show-notes", true);
		this.convention && $octave.setAttribute("convention", this.convention);
		return $octave;
	}

	playNote({ note, octave }) {
		this.visualPlayNote({ note, octave });
		this.dispatchEvent(
			new CustomEvent("note", {
				bubbles: true,
				detail: { note, octave },
			})
		);
	}

	shiftOctaves(event) {
		if (event.key === "ArrowLeft") {
			this.octaves = Math.max(1, this.octaves - 1);
		} else if (event.key === "ArrowRight") {
			this.octaves = Math.min(this.octaves + 1, this.maxOctave);
		}
	}

	moveRootOctave(event) {
		if (event.key === "ArrowDown") {
			this.rootOctave = Math.max(0, this.rootOctave - 1);
		} else if (event.key === "ArrowUp") {
			this.rootOctave = Math.min(
				this.maxOctave - this.octaves,
				this.rootOctave + 1
			);
		}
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
	visualPlayNote(note) {
		const { octave, note: name } = note;
		const noteSelector = `piano-note[octave="${octave}"][name="${name}"]`;
		const $note = this.querySelector(noteSelector);
		if ($note && typeof $note.visualPlay === "function") {
			$note.visualPlay();
		}
	}
}

customElements.define("piano-layout", PianoLayout);

export default PianoLayout;
