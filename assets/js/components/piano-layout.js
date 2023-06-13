import { keyboardTable, chromaticScaleNotes } from "../config.js";

// displays a piano-layout
class PianoLayout extends HTMLElement {
	static get observedAttributes() {
		return [
			"root-octave", // starting from the "root-octave"
			"octaves", // for as low as many "octaves",
			"max-octave", // from 1 to "max-octave" (9)
			"show-octaves", // it will "show-octave" index
			"show-notes", // it will "show-notes" names
			"convention", // using the specified notation "convention"
			"show-input-keyboard", // and display "keyboard inputs"
			"keyboard-language", // using the browser language's for keyboard layout
			"input-keyboard", // if "input-keyboard" is activated
			"input-mouse", // also for "input-mouse"
			"input-midi", // and the incoming "input-midi"
			"output-midi", // and can also send "output-midi"
		];
	}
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
	set showOctaves(bool) {
		this.setAttribute("show-octaves", bool.toString());
	}
	get showOctaves() {
		return this.getAttribute("show-octaves") === "true";
	}
	get outputMidi() {
		return this.getAttribute("output-midi") === "true";
	}
	get inputMidi() {
		return this.getAttribute("input-midi") === "true";
	}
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
	set showNotes(bool) {
		this.setAttribute("show-notes", bool.toString());
	}
	get showNotes() {
		return this.getAttribute("show-notes") === "true";
	}
	set convention(str) {
		this.setAttribute("convention", str);
	}
	get convention() {
		const convAttr = this.getAttribute("convention");
		const conventions = ["english", "latin"];
		const convFound = conventions.includes(convAttr);
		return convAttr || conventions[0];
	}
	get userInputRequested() {
		return this.inputKeyboard || this.inputMidi || this.inputMouse;
	}

	attributeChangedCallback() {
		this.render();
	}
	constructor() {
		super();
		this._userInputListeners = [];
		this.keyboardTable = null;
		this.mouseDown = false;
		this.midi = null;
	}
	async connectedCallback() {
		if (this.userInputRequested) {
			this.setAttribute("tabindex", 0);
		}
		if (this.inputKeyboard) {
			this.keyboardTable = keyboardTable[this.keyboardLanguage];
		}
		/* for input keyboard & mouse, only listen when focused */
		if (this.inputKeyboard || this.inputMouse) {
			this.focusListener = this.handleFocus.bind(this);
			this.addEventListener("blur", this.focusListener.bind(this));
			this.addEventListener("focus", this.focusListener.bind(this));
		}
		/* for input/output midi, listen/send even when not focused */
		if (this.inputMidi || this.outputMidi) {
			try {
				this.midi = await navigator.requestMIDIAccess({ sysex: false });
				this.midi.addEventListener(
					"statechange",
					this.onMidiStatechange.bind(this)
				);
			} catch (e) {
				console.info("Could not get MIDI input authorization", e);
			}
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
			this.addEventListeners();
			this.setAttribute("input-active", true);
		}
		if (e.type === "blur") {
			this.removeEventListeners();
			this.removeAttribute("input-active");
		}
	}
	inputListenersMap = {
		keyboard: {
			keydown: this.onKeydown,
		},
		midi: {
			midimessage: this.onMidimessage,
		},
		mouse: {
			mousedown: this.onMousedown,
			mousemove: this.onMousemove,
			mouseup: this.onMouseup,
			mouseleave: this.onMouseleave,
			touchstart: this.onTouchstart,
			touchmove: this.onTouchmove,
			touchend: this.onTouchend,
		},
	};
	async addEventListeners() {
		const { keyboard, mouse, midi } = this.inputListenersMap;
		if (this.inputKeyboard) {
			Object.entries(keyboard).forEach(this.addListenerEntry.bind(this));
		}
		if (this.inputMidi) {
			Object.entries(midi).forEach(this.addListenerEntry.bind(this));
		}
		if (this.inputMouse) {
			Object.entries(mouse).forEach(this.addListenerEntry.bind(this));
		}
	}
	removeEventListeners() {
		if (this._userInputListeners && this._userInputListeners.length) {
			this._userInputListeners.forEach(([event, listener]) => {
				this.removeEventListener(event, listener);
			});
			this._userInputListeners = [];
		}
		if (this.midi && this.midi.inputs) {
			this.midi.inputs.forEach((midiInput) => {
				// should remove midi channels ?
			});
		}
	}
	addListenerEntry(inputListener) {
		const [event, handler] = inputListener;
		const listener = handler.bind(this);
		this.addEventListener(event, listener);
		this._userInputListeners.push([event, listener]);
	}
	onMidiStatechange(event) {
		console.log(event.port.name, event.port.manufacturer, event.port.state);
	}
	onMidimessage(event) {
		let str = `MIDI message received at timestamp ${event.timeStamp}[${event.data.length} bytes]: `;
		for (const character of event.data) {
			str += `0x${character.toString(16)} `;
		}
		console.log(str);
	}
	onClick(event) {
		let $pianoNote = this.getNoteDomfromTarget(event.target);
		if (!$pianoNote) return;
		const note = this.getDomNoteInfo($pianoNote);
		this.playNote(note);
	}
	onKeydown(event) {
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
	onTouchstart(event) {
		this.mouseDown = true;
		const $pianoNote = this.getNoteDomfromTarget(event.target);
		if (!$pianoNote) return;
		const note = this.getDomNoteInfo($pianoNote);
		this.playNote(note);
	}
	onTouchmove(event) {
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
	onTouchend(event) {
		this.mouseDown = false;
	}
	onMousedown(event) {
		this.mouseDown = true;
		this.playNoteUnderMouse(event);
	}
	onMousemove(event) {
		if (this.mouseDown) {
			this.playNoteUnderMouse(event);
		}
	}
	onMouseup(event) {
		this.mouseDown = false;
	}
	onMouseleave(event) {
		this.onMouseup(event);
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

	getDomNoteInfo($pianoNote) {
		const attrs = ["octave", "color", "midi", "name"];
		const info = {};
		attrs.forEach((attrName) => {
			const attrVal = $pianoNote.getAttribute(attrName);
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
	playNoteUnderMouse(event) {
		let $note = this.getNoteDomfromTarget(event.target);
		if ($note && $note.getAttribute("is-playing")) {
			/* alternatively, this.mouseDown could store the last note, to not repeat it? */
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

	playNote({ note, octave, midi }) {
		this.visualPlayNote({ note, octave });
		this.dispatchEvent(
			new CustomEvent("note", {
				bubbles: true,
				detail: { note, octave, midi },
			})
		);
		console.log(this.midi);
		const portID = 1;
		const noteOnMessage = [0x90, midi, 0x7f]; // note on, C, full velocity
		chromaticScaleNotes;
		const output = this.midi.outputs.get(portID);
		var out = this.midi.outputs.get(
			"EdwdWOEeFl8yfVjZHUY3O5AeZfHeSwDKoB+HtwqI9a0="
		);
		/* debugger; */
		out.send(noteOnMessage); // sends the message.
	}
	visualPlayNote(note) {
		const { octave, note: name } = note;
		const noteSelector = `piano-note[octave="${octave}"][name="${name}"]`;
		const $note = this.querySelector(noteSelector);
		if ($note && typeof $note.visualPlay === "function") {
			$note.visualPlay();
		}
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
	render() {
		this.innerHTML = "";
		Array(this.octaves)
			.fill(0)
			.forEach((_, index) => {
				const $octave = this.createOctaveElement(index);
				this.append($octave);
			});
	}
	createOctaveElement(index) {
		const $octave = document.createElement("piano-octave");
		$octave.setAttribute("index", index + this.rootOctave);
		this.showOctaves && $octave.setAttribute("show-info", true);
		this.showNotes && $octave.setAttribute("show-notes", true);
		this.convention && $octave.setAttribute("convention", this.convention);
		return $octave;
	}
}
customElements.define("piano-layout", PianoLayout);

export default PianoLayout;
