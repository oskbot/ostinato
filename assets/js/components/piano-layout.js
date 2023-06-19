import {
	keyboardTable,
	chromaticScaleNotes,
	midiNotes,
	midiNotesMap,
	midiMessages,
} from "../config.js";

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
		this.midi = null;
		this.midiNotes = {};
		this.pushdown = false;
		this.inputListenersMap = {
			keyboard: {
				keydown: this.onKeydown,
				keyup: this.onKeyup,
			},
			midi: {
				midimessage: this.onMidimessage,
			},
			mouse: {
				mousedown: this.onPushdown,
				mousemove: this.onPushdrag,
				mouseup: this.onPushup,
				mouseleave: this.onPushup,
				touchstart: this.onPushdown,
				touchmove: this.onPushdrag,
				touchend: this.onPushup,
			},
		};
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
			this.midiOutput = null;
			this.midiInput = null;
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
		console.info("onMidiStatechange", event);
		this.render();
	}
	onMidimessage(event) {
		console.log("onMidimessage", event);
	}
	onKeydown(event) {
		if (
			["OS", "Control", "Alt"].includes(event.key) ||
			event.ctrlKey ||
			event.altKey
		) {
			return;
		}
		const key = event.key;
		const isPianoKey = this.keyIsPianoKey(key);
		if (isPianoKey) {
			event.preventDefault();
			const keyboardNote = this.getKeyboardNoteInfo(key);
			if (!keyboardNote) return;
			const note = this.getKeyboardNoteMidiInfo(keyboardNote);
			if (note && !event.repeat) {
				this.playNote(note);
			}
		} else if (key === "ArrowLeft" || key === "ArrowRight") {
			event.preventDefault();
			this.shiftOctaves(event);
		} else if (key === "ArrowUp" || key === "ArrowDown") {
			event.preventDefault();
			this.moveRootOctave(event);
		}
	}
	onKeyup(event) {
		const key = event.key;
		const isPianoKey = this.keyIsPianoKey(key);
		if (!isPianoKey) return;
		const keyboardNote = this.getKeyboardNoteInfo(key);
		if (!keyboardNote) return;
		const note = this.getKeyboardNoteMidiInfo(keyboardNote);
		if (note) {
			this.stopNote(note);
		}
	}
	onPushdown(event) {
		this.pushdown = true;
		const $pianoNote = this.getNoteDomfromTarget(event.target);
		console.log("stopped dragging", $pianoNote);
		if (!$pianoNote) return;
		event.preventDefault();
		const note = this.getDomNoteInfo($pianoNote);
		if (this.midiNotes[note.midi]) return;
		this.playNote(note);
	}
	onPushdrag(event) {
		if (!this.pushdown) return;
		let $pianoNote;
		if (event.touches && event.touches.length) {
			const touch = event.touches[0];
			const targetElement = document.elementFromPoint(
				touch.clientX,
				touch.clientY
			);
			$pianoNote = this.getNoteDomfromTarget(targetElement);
		} else {
			$pianoNote = this.getNoteDomfromTarget(event.target);
		}
		if (!$pianoNote) return;
		event.preventDefault();
		const note = this.getDomNoteInfo($pianoNote);
		if (this.midiNotes[note.midi]) return;
		this.playNote(note);
	}
	onPushup({ target }) {
		this.pushdown = false;
		const $pianoNote = this.getNoteDomfromTarget(target);
		if ($pianoNote) {
			const note = this.getDomNoteInfo($pianoNote);
			this.stopNote(note);
		}
		Object.keys(this.midiNotes).forEach((midiNote) => {
			const note = this.getMidiNoteInfo(midiNote);
			this.stopNote({ midi: midiNote });
		});
	}
	getMidiNoteInfo(midiNote) {
		return midiNotesMap[midiNote];
	}
	getKeyboardNoteMidiInfo(keyboardNote) {
		const { octave, note } = keyboardNote;
		const actualOctave = octave + this.rootOctave;
		return {
			note,
			octave: actualOctave,
			midi: midiNotes[note][actualOctave],
		};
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
		const attrs = ["octave", "midi", "name"];
		const info = {};
		attrs.forEach((attrName) => {
			const attrVal = $pianoNote.getAttribute(attrName);
			if (attrName === "name") {
				info["note"] = attrVal;
			} else if (["octave", "midi"].includes(attrName)) {
				try {
					const attrValAsNum = Number(attrVal);
					info[attrName] = attrValAsNum;
				} catch (e) {}
			} else {
				info[attrName] = attrVal;
			}
		});
		return info;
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

	stopNote(note) {
		this.midiStopNote(note);
		this.visualStopNote(note);
		delete this.midiNotes[note.midi];
		this.dispatchEvent(
			new CustomEvent("noteoff", {
				bubbles: true,
				detail: note,
			})
		);
	}
	playNote(newNote) {
		const { note, octave, midi } = newNote;
		const isPlaying = this.midiNotes[midi];
		if (isPlaying) return;
		this.midiNotes[midi] = true;
		this.midiPlayNote({ midi });
		this.visualPlayNote({ note, octave, midi });
		this.dispatchEvent(
			new CustomEvent("noteon", {
				bubbles: true,
				detail: newNote,
			})
		);
	}
	visualPlayNote(note) {
		const $note = this.querySelectorNote(note);
		if ($note && typeof $note.visualPlay === "function") {
			$note.visualPlay();
		}
	}
	visualStopNote(note) {
		const $note = this.querySelectorNote(note);
		if ($note && typeof $note.visualStop === "function") {
			$note.visualStop();
		}
	}
	querySelectorNote({ octave, name, midi }) {
		if (midi) {
			return this.querySelector(`piano-note[midi="${midi}"]`);
		} else if (octave && name) {
			return this.querySelector(
				`piano-note[octave="${octave}"][name="${name}"]`
			);
		}
	}
	midiPlayNote({ midi }) {
		if (this.midiOutput) {
			const noteOnMessage = [midiMessages.play.statusByte, midi, 0x7f];
			this.midiOutput.send(noteOnMessage);
		}
	}
	midiStopNote(note) {
		const { midi } = note;
		if (this.midiOutput) {
			const noteOffMessage = [midiMessages.stop.statusByte, midi, 0x00];
			this.midiOutput.send(noteOffMessage);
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
		if (this.midi && (this.outputMidi || this.inputMidi)) {
			console.log("this.midi", this.midi);
			const $settings = document.createElement("piano-settings");
			this.outputMidi && $settings.append(this.createSelectMidiOutputElement());
			this.inputMidi && $settings.append(this.createSelectMidiInputElement());
			this.append($settings);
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
	createSelectMidiOutputElement() {
		if (!this.midi || !this.midi.outputs || !this.midi.outputs.length) return;
		const rootText = "midi-out";
		const $outputSelector = document.createElement("select");
		this.midi.outputs.forEach((output) => {
			let $option = document.createElement("option");
			$option.value = output.id;
			$option.text = `${output.name}@${rootText}`;
			$outputSelector.append($option);
		});
		const $defaultOption = document.createElement("option");
		$defaultOption.text = rootText;
		$defaultOption.disabled = true;
		$defaultOption.selected = true;
		$outputSelector.prepend($defaultOption);
		$outputSelector.addEventListener("change", (event) => {
			const { value } = event.target;
			this.midiOutput = this.midi.outputs.get(value);
		});
		return $outputSelector;
	}
	createSelectMidiInputElement() {
		if (!this.midi || !this.midi.inputs || !this.midi.inputs.length) return;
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
customElements.define("piano-layout", PianoLayout);

export default PianoLayout;
