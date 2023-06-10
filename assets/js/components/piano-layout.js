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
			this.focusListener = this.handleFocus.bind(this);
			this.addEventListener("blur", this.focusListener);
			this.addEventListener("focus", this.focusListener);
		}
		this.render();
	}
	disconnectedCallback() {
		if (this.inputKeyboard || this.inputMouse) {
			this.removeEventListeners();
			this.removeEventListener("blur", this.focusListener);
			this.removeEventListener("focus", this.focusListener);
		}
	}

	handleFocus(e) {
		if (e.type === "focus") {
			console.log("handle focus");
			this.addEventListeners();
			this.setAttribute("input-active", true);
		}
		if (e.type === "blur") {
			console.log("handle blur");
			this.removeEventListeners();
			this.removeAttribute("input-active");
		}
	}
	addEventListeners() {
		if (this.inputKeyboard) {
			this.keydownListener = this.handleKeydown.bind(this);
			this.addEventListener("keydown", this.keydownListener);
		}
		if (this.inputMouse) {
			this.clickListener = this.handleMouseClick.bind(this);
			this.mousedownListener = this.handleMouseDown.bind(this);
			this.mousemoveListener = this.handleMouseMove.bind(this);
			this.mouseupListener = this.handleMouseUp.bind(this);
			this.mouseleaveListener = this.handleMouseUp.bind(this);
			this.touchstartListener = this.handleTouchStart.bind(this);
			this.touchmoveListener = this.handleTouchMove.bind(this);
			this.touchendListener = this.handleTouchEnd.bind(this);

			this.addEventListener("click", this.clickListener);
			this.addEventListener("mousedown", this.mousedownListener);
			this.addEventListener("mousemove", this.mousemoveListener);
			this.addEventListener("mouseup", this.mouseupListener);
			this.addEventListener("mouseleave", this.mouseleaveListener);
			this.addEventListener("touchstart", this.touchstartListener);
			this.addEventListener("touchmove", this.touchmoveListener);
			this.addEventListener("touchend", this.touchendListener);
		}
	}

	removeEventListeners() {
		if (this.inputKeyboard) {
			this.removeEventListener("keydown", this.keydownListener);
		}
		if (this.inputMouse) {
			this.removeEventListener("click", this.clickListener);
			this.removeEventListener("mousedown", this.mousedownListener);
			this.removeEventListener("mousemove", this.mousemoveListener);
			this.removeEventListener("mouseup", this.mouseupListener);
			this.removeEventListener("mouseleave", this.mouseleaveListener);
			this.removeEventListener("touchstart", this.touchstartListener);
			this.removeEventListener("touchmove", this.touchmoveListener);
			this.removeEventListener("touchend", this.touchendListener);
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

	handleMouseClick(event) {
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
			/* event.preventDefault(); */
			note.octave = note.octave + this.rootOctave;
			this.playNote(note);
		} else if (key === "ArrowLeft" || key === "ArrowRight") {
			this.shiftOctaves(event);
		} else if (key === "ArrowUp" || key === "ArrowDown") {
			this.moveRootOctave(event);
		}
	}

	handleTouchStart(event) {
		this.mouseDown = true;
		const $pianoNote = this.getNoteDomfromTarget(event.target);
		if (!$pianoNote) return;
		const note = this.getDomNoteInfo($pianoNote);
		this.playNote(note);
	}

	handleTouchMove(event) {
		if (this.mouseDown) {
			const touch = event.touches[0];
			const targetElement = document.elementFromPoint(
				touch.clientX,
				touch.clientY
			);
			if (!targetElement) return;
			const $pianoNote = this.getNoteDomfromTarget(targetElement);
			if (!$pianoNote) return;
			event.preventDefault();
			const note = this.getDomNoteInfo($pianoNote);
			this.playNote(note);
		}
	}

	handleTouchEnd(event) {
		console.log("touch end");
		this.mouseDown = false;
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
