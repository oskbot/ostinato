import { keyboardTable } from "../config.js";
import { MIDI_NOTES, MIDI_NOTES_MAP } from "../midi-gm.js";
import { midiAccess } from "./midi-access.js";
import { transposeMidi } from "../midi-transpose.js";
import { ui } from "../../i18n/index.js";

/*
  <piano-layout> a playable keyboard.

  Attributes (all optional):
  - root-octave (1): first octave drawn; octaves (1): how many
  - show-notes, show-octaves ("true"): draw note names, octave numbers
  - convention: "english" (C D E) or "latin" (do re mi)
  - names: how the keys are labelled: "letters" (default), "german" (H, Cis, Es), "solfege" (do ré mi)
  - input-mouse ("true"): mouse, touch and pen; one note per finger, slide to glide
  - input-keyboard ("true"): the computer keys play while it has focus
  - keyboard-octave: octave the computer keys start at (default root-octave)
  - keyboard-language: key layout, "en-us" or "de-de" (default the browser's, else en-us)
  - input-midi ("true"): play from the MIDI keyboard picked in <piano-midi>
  - output-midi ("true"): send what is played on screen to the picked MIDI output
  - velocity: for screen and computer keys (default 100)
  - modal-shift: play N semitones above the key pressed
  State it reflects: input-active (focused), sustain (pedal down)

  Events (bubbling): noteon / noteoff, detail { midi, name, octave, velocity,
  channel, source: "pointer" | "keyboard" | "midi" | "api", demo? };
  midimessage { data, input } for every raw MIDI message; sustainon / sustainoff,
  controlchange, programchange, pitchbend, modulation, aftertouch, polyaftertouch.
*/
const RENDER_ATTRS = ["root-octave", "octaves", "show-octaves", "show-notes", "convention", "names"];

export default class PianoLayout extends HTMLElement {
	static get observedAttributes() {
		return [...RENDER_ATTRS, "max-octave", "modal-shift", "keyboard-language", "input-keyboard", "input-mouse", "input-midi", "output-midi"];
	}
	set octaves(num) { this.setAttribute("octaves", num); }
	get octaves() { return Number(this.getAttribute("octaves")) || 1; }
	set rootOctave(num) { this.setAttribute("root-octave", num); }
	get rootOctave() { return Number(this.getAttribute("root-octave")) || 1; }
	get maxOctave() { return Number(this.getAttribute("max-octave")) || 9; }
	set showOctaves(bool) { this.setAttribute("show-octaves", String(bool)); }
	get showOctaves() { return this.getAttribute("show-octaves") === "true"; }
	get outputMidi() { return this.getAttribute("output-midi") === "true"; }
	get inputMidi() { return this.getAttribute("input-midi") === "true"; }
	get inputMidiClock() { return this.getAttribute("input-midi-clock") === "true"; }
	get inputMouse() { return this.getAttribute("input-mouse") === "true"; }
	get inputKeyboard() { return this.getAttribute("input-keyboard") === "true"; }
	get keyboardLanguage() {
		return (this.getAttribute("keyboard-language") || navigator.language || "en-us").toLowerCase();
	}
	get keyboardOctave() {
		const n = Number(this.getAttribute("keyboard-octave"));
		return Number.isFinite(n) && this.hasAttribute("keyboard-octave") ? n : this.rootOctave;
	}
	get velocity() { return Number(this.getAttribute("velocity")) || 100; }
	get showInputKeyboard() { return this.getAttribute("show-input-keyboard") === "true"; }
	set showNotes(bool) { this.setAttribute("show-notes", String(bool)); }
	get showNotes() { return this.getAttribute("show-notes") === "true"; }
	set convention(str) { this.setAttribute("convention", str); }
	get convention() { return this.getAttribute("convention") || "english"; }
	set modalShift(num) { this.setAttribute("modal-shift", num); }
	get modalShift() { return Number(this.getAttribute("modal-shift")) || 0; }
	get userInputRequested() { return this.inputKeyboard || this.inputMidi || this.inputMouse; }
	/* the notes sounding now, { [midi]: true } (kept for older callers) */
	get midiNotes() {
		return Object.fromEntries([...this._sounding.keys()].map((m) => [m, true]));
	}

	constructor() {
		super();
		this._held = new Map(); // source -> note it holds down
		this._sounding = new Map(); // midi -> Set of sources holding it
		this._pointers = new Map(); // pointerId -> source while the finger is down
		this._out = new Map(); // midi -> channel of a note on sent to the MIDI output
		this._midiShift = new Map(); // `${inputId}:${channel}:${raw}` -> shifted midi while held
		this.keyboardTable = null;
		this.onKeydown = this.onKeydown.bind(this);
		this.onKeyup = this.onKeyup.bind(this);
		this.onPointer = this.onPointer.bind(this);
		this.onPointerEnd = this.onPointerEnd.bind(this);
		this.onMidiMessage = this.onMidiMessage.bind(this);
		this.onFocusChange = this.onFocusChange.bind(this);
		this.onHide = this.onHide.bind(this);
		this.onContextMenu = (e) => e.target.closest?.("piano-note") && e.preventDefault();
	}

	attributeChangedCallback(name, oldVal, newVal) {
		if (oldVal === newVal || !this.isConnected) return;
		if (RENDER_ATTRS.includes(name)) this.render();
		else this.setup();
	}
	connectedCallback() {
		this.setup();
		this.render();
		window.addEventListener("blur", this.onHide);
		document.addEventListener("visibilitychange", this.onHide);
		window.addEventListener("pagehide", this.onHide);
		this._onLang ??= () => this._ownLabel && this.setAttribute("aria-label", this.ownLabel());
		document.addEventListener("lang:change", this._onLang);
	}
	/* its name for screen readers, in the page's language, unless you gave it one */
	ownLabel() {
		return ui(this.inputKeyboard ? "piano_keys_about" : "piano");
	}
	disconnectedCallback() {
		this.releaseAll();
		this.teardown();
		window.removeEventListener("blur", this.onHide);
		document.removeEventListener("visibilitychange", this.onHide);
		window.removeEventListener("pagehide", this.onHide);
		document.removeEventListener("lang:change", this._onLang);
	}
	/* listen to what the attributes ask for, and nothing else */
	setup() {
		this.teardown();
		if (this.userInputRequested && !this.hasAttribute("tabindex")) this.setAttribute("tabindex", 0);
		// for screen readers: one instrument to play, not a row of unnamed boxes
		if (this.userInputRequested && !this.hasAttribute("role")) {
			this.setAttribute("role", "application");
			this.setAttribute("aria-roledescription", ui("piano"));
		}
		if (this.userInputRequested && (this._ownLabel || !this.hasAttribute("aria-label"))) {
			this._ownLabel = true;
			this.setAttribute("aria-label", this.ownLabel());
		}
		this.keyboardTable = this.inputKeyboard ? this.findKeyboardTable() : null;
		if (this.inputKeyboard) {
			this.addEventListener("focus", this.onFocusChange);
			this.addEventListener("blur", this.onFocusChange);
			if (document.activeElement === this) this.onFocusChange({ type: "focus" });
		}
		if (this.inputMouse) {
			this.addEventListener("pointerdown", this.onPointer);
			this.addEventListener("pointermove", this.onPointer);
			for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) this.addEventListener(t, this.onPointerEnd);
			this.addEventListener("contextmenu", this.onContextMenu);
		}
		if (this.inputMidi && midiAccess) midiAccess.addEventListener("message", this.onMidiMessage);
	}
	teardown() {
		this.removeEventListener("focus", this.onFocusChange);
		this.removeEventListener("blur", this.onFocusChange);
		this.removeEventListener("keydown", this.onKeydown);
		this.removeEventListener("keyup", this.onKeyup);
		this.removeEventListener("pointerdown", this.onPointer);
		this.removeEventListener("pointermove", this.onPointer);
		for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) this.removeEventListener(t, this.onPointerEnd);
		this.removeEventListener("contextmenu", this.onContextMenu);
		midiAccess?.removeEventListener("message", this.onMidiMessage);
	}
	findKeyboardTable() {
		const lang = this.keyboardLanguage;
		const prefix = lang.split("-")[0];
		const match = Object.keys(keyboardTable).find((k) => k.split("-")[0] === prefix && prefix !== "en");
		return keyboardTable[lang] || keyboardTable[match] || keyboardTable["en-us"];
	}
	onFocusChange(e) {
		if (e.type === "focus") {
			this.addEventListener("keydown", this.onKeydown);
			this.addEventListener("keyup", this.onKeyup);
			this.setAttribute("input-active", "");
		} else {
			this.removeEventListener("keydown", this.onKeydown);
			this.removeEventListener("keyup", this.onKeyup);
			this.removeAttribute("input-active");
			this.releaseAll((s) => s.startsWith("key:"));
		}
	}
	/* tab hidden, window left, page gone: keyups and pointerups won't come.
	   A MIDI keyboard still sends its own; code that holds keys (hold:) lets go itself */
	onHide(e) {
		if (e.type === "visibilitychange" && document.visibilityState !== "hidden") return;
		this.releaseAll((s) => !s.startsWith("midi:") && !s.startsWith("hold:"));
		this._pointers.clear();
	}

	/* ---- the one place notes start and stop ---- */

	/* source: who holds the key ("pointer:3", "key:KeyA", "midi:<input>:0:60", "api:60",
	   "hold:1:60"); a key sounds while any source holds it. Demos and you are told apart:
	   each gets its own noteon when the first of its kind presses a key and its own noteoff
	   when the last of its kind lets go, so a lesson hears your note on a key a demo holds */
	press(source, base, { velocity, channel, kind, shift = true, demo } = {}) {
		if (!base) return;
		const midi = base.midi + (shift ? this.modalShift : 0);
		const info = MIDI_NOTES_MAP[midi];
		if (!info) return;
		const prev = this._held.get(source);
		if (prev?.midi === midi) return;
		if (prev) this.release(source);
		const note = { ...info, velocity: velocity ?? this.velocity, channel: channel ?? 0, source: kind || source.split(":")[0] };
		if (demo) note.demo = true;
		this._held.set(source, note);
		const holders = this._sounding.get(midi) || new Set();
		const first = !holders.size;
		const kin = this.kin(holders, note);
		holders.add(source);
		this._sounding.set(midi, holders);
		if (!kin) this.dispatchEvent(new CustomEvent("noteon", { bubbles: true, detail: note }));
		if (!first) return;
		if (this.outputMidi && note.source !== "midi") {
			midiAccess?.send([0x90 | note.channel, midi, note.velocity]);
			this._out.set(midi, note.channel);
		}
		this.querySelectorNote(note)?.visualPlay?.(note);
	}
	/* does another of these sources hold its key the way note does (demo, or you)? */
	kin(sources, note) {
		for (const s of sources) if (!!this._held.get(s)?.demo === !!note.demo) return true;
		return false;
	}
	release(source) {
		const note = this._held.get(source);
		if (!note) return;
		this._held.delete(source);
		const holders = this._sounding.get(note.midi);
		holders?.delete(source);
		if (!holders || !this.kin(holders, note)) this.dispatchEvent(new CustomEvent("noteoff", { bubbles: true, detail: note }));
		if (holders?.size) return;
		this._sounding.delete(note.midi);
		// the output hears the off for every on it got, whoever lets go last (a MIDI key, say)
		if (this._out.has(note.midi)) midiAccess?.send([0x80 | this._out.get(note.midi), note.midi, 0]);
		this._out.delete(note.midi);
		this.querySelectorNote(note)?.visualStop?.(note);
	}
	releaseAll(filter = () => true) {
		for (const source of [...this._held.keys()]) if (filter(source)) this.release(source);
	}

	/* ---- public: play and stop from code ---- */

	playNote(noteData) {
		if (!noteData) return;
		const { midi, velocity, channel, demo } = noteData;
		this.press(noteData.source || `api:${midi}`, MIDI_NOTES_MAP[midi], { velocity, channel, demo, kind: demo ? "api" : undefined });
	}
	stopNote(noteData) {
		if (!noteData) return;
		if (noteData.source && this._held.has(noteData.source)) return this.release(noteData.source);
		// no source: what code started on that key, never your fingers or another's hold
		const midi = noteData.midi + this.modalShift;
		for (const [source, note] of [...this._held]) if (note.midi === midi && source.startsWith("api:")) this.release(source);
	}

	/* ---- touch, mouse, pen ---- */

	onPointer(event) {
		const down = event.type === "pointerdown";
		if (down) {
			if (event.pointerType === "mouse" && event.button !== 0) return;
		} else if (!this._pointers.has(event.pointerId)) return;
		const $note = this.getNoteDomfromTarget(down ? event.target : document.elementFromPoint(event.clientX, event.clientY));
		const source = `pointer:${event.pointerId}`;
		if (down) {
			if (!$note || !this.contains($note)) return;
			event.preventDefault();
			this._pointers.set(event.pointerId, source);
		}
		if (!$note || !this.contains($note)) {
			// slid off the keys: let go, pick up again if the finger comes back
			this.release(source);
			return;
		}
		const velocity = event.pointerType === "pen" && event.pressure > 0 ? Math.max(1, Math.round(event.pressure * 127)) : undefined;
		this.press(source, this.getDomNoteInfo($note), { velocity, kind: "pointer" });
		if (down) {
			// after the sound: capture so a slide keeps playing, and focus so the computer keys play
			try { this.setPointerCapture(event.pointerId); } catch (e) {}
			if (this.inputKeyboard && document.activeElement !== this) this.focus({ preventScroll: true });
		}
	}
	onPointerEnd(event) {
		if (!this._pointers.has(event.pointerId)) return;
		this._pointers.delete(event.pointerId);
		this.release(`pointer:${event.pointerId}`);
	}

	/* ---- computer keyboard ---- */

	onKeydown(event) {
		if (event.ctrlKey || event.altKey || event.metaKey || ["OS", "Control", "Alt", "Meta"].includes(event.key)) return;
		const { key, shiftKey } = event;
		if (this.keyIsPianoKey(key)) {
			event.preventDefault();
			if (event.repeat) return;
			const note = this.getKeyboardNoteMidiInfo(this.getKeyboardNoteInfo(key));
			this.press(`key:${event.code || key}`, note, { kind: "keyboard" });
		} else if (key === "ArrowLeft" || key === "ArrowRight") {
			event.preventDefault();
			shiftKey ? this.modalShiftRoot(event) : this.shiftOctaves(event);
		} else if (key === "ArrowUp" || key === "ArrowDown") {
			event.preventDefault();
			this.moveRootOctave(event);
		}
	}
	onKeyup(event) {
		// whatever that key started, even if the octave moved since
		this.release(`key:${event.code || event.key}`);
	}
	getKeyboardNoteMidiInfo(keyboardNote) {
		if (!keyboardNote) return;
		const { octave, name } = keyboardNote;
		const actualOctave = octave + this.keyboardOctave;
		const midi = MIDI_NOTES[name]?.[actualOctave];
		return midi === undefined ? undefined : { name, octave: actualOctave, midi };
	}
	getKeyboardNoteInfo(key) {
		const keyInfo = this.keyboardTable?.[key] || this.keyboardTable?.[key?.toLowerCase?.()];
		return keyInfo ? { ...keyInfo } : undefined;
	}
	keyIsPianoKey(key) {
		return !!this.getKeyboardNoteInfo(key);
	}

	/* ---- MIDI in ---- */

	onMidiMessage({ detail }) {
		const { data: rawData, input } = detail;
		const inputId = input?.id ?? "";
		const data = transposeMidi(rawData, this.modalShift, this._midiShift, inputId);
		if (!data) return;
		// raw bytes first, so a synth listening hears it before anything else runs
		this.dispatchEvent(new CustomEvent("midimessage", { bubbles: true, detail: data === rawData ? detail : { ...detail, data } }));
		const type = data[0] & 0xf0, channel = data[0] & 0x0f, d1 = data[1], d2 = data[2];
		const source = `midi:${inputId}:${channel}:${rawData[1]}`;
		if (type === 0x90 && d2 > 0) return this.press(source, MIDI_NOTES_MAP[d1], { velocity: d2, channel, shift: false, kind: "midi" });
		if (type === 0x80 || type === 0x90) return this.release(source);
		const info = { channel, input, data };
		if (type === 0xb0) {
			if (d1 === 64) {
				this.toggleAttribute("sustain", d2 >= 64);
				return this.emit(d2 >= 64 ? "sustainon" : "sustainoff", { ...info, value: d2 });
			}
			if (d1 === 120 || d1 === 123) {
				const prefix = `${inputId}:${channel}:`;
				for (const k of this._midiShift.keys()) if (k.startsWith(prefix)) this._midiShift.delete(k);
				this.releaseAll((s) => s.startsWith(`midi:${inputId}:${channel}:`));
			}
			if (d1 === 1) this.emit("modulation", { ...info, value: d2 });
			return this.emit("controlchange", { ...info, controller: d1, value: d2 });
		}
		if (type === 0xc0) return this.emit("programchange", { ...info, program: d1 });
		if (type === 0xe0) return this.emit("pitchbend", { ...info, value: ((d2 << 7) | d1) - 8192 });
		if (type === 0xd0) return this.emit("aftertouch", { ...info, value: d1 });
		if (type === 0xa0) return this.emit("polyaftertouch", { ...info, midi: d1, value: d2 });
	}
	emit(type, detail) {
		this.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
	}

	/* ---- moving around (focused standalone keyboard) ---- */

	modalShiftRoot(event) {
		this.modalShift = Math.max(-11, Math.min(11, this.modalShift + (event.key === "ArrowLeft" ? -1 : 1)));
	}
	shiftOctaves(event) {
		this.octaves = Math.max(1, Math.min(this.maxOctave, this.octaves + (event.key === "ArrowLeft" ? -1 : 1)));
	}
	moveRootOctave(event) {
		const by = event.key === "ArrowDown" ? -1 : 1;
		this.rootOctave = Math.max(0, Math.min(this.maxOctave - this.octaves, this.rootOctave + by));
	}

	/* ---- DOM ---- */

	getMidiNoteInfo(midiNote) {
		const info = MIDI_NOTES_MAP[midiNote];
		return info ? { ...info } : undefined;
	}
	getDomNoteInfo($pianoNote) {
		return { name: $pianoNote.getAttribute("name"), octave: Number($pianoNote.getAttribute("octave")), midi: Number($pianoNote.getAttribute("midi")) };
	}
	getNoteDomfromTarget(target) {
		return target?.closest?.("piano-note") || undefined;
	}
	isDomPianoNote($el) {
		return $el?.nodeName === "PIANO-NOTE";
	}
	querySelectorNote({ midi }) {
		return this.querySelector(`piano-note[midi="${midi}"]`);
	}
	visualPlayNote(note) {
		this.querySelectorNote(note)?.visualPlay?.(note);
	}
	visualStopNote(note) {
		this.querySelectorNote(note)?.visualStop?.(note);
	}
	render() {
		this.innerHTML = "";
		for (let i = 0; i < this.octaves; i++) this.append(this.createOctaveElement(i));
		// keys held across a redraw stay lit
		for (const midi of this._sounding.keys()) {
			const note = this._held.get([...this._sounding.get(midi)][0]);
			note && this.visualPlayNote(note);
		}
		if (!this.hasAttribute("no-center")) requestAnimationFrame(() => this.centerOn());
	}
	/* on a narrow screen the keys scroll sideways: open on middle C
	   (MIDI 60, or the "center-midi" attribute), not on the lowest key */
	centerOn(midi = Number(this.getAttribute("center-midi")) || 60) {
		if (this.scrollWidth <= this.clientWidth) return;
		const $note = this.querySelector(`piano-note[midi="${midi}"]`);
		if (!$note) return;
		const left = $note.getBoundingClientRect().left - this.getBoundingClientRect().left + this.scrollLeft;
		this.scrollLeft = left - this.clientWidth / 2;
	}
	createOctaveElement(index) {
		const $octave = document.createElement("piano-octave");
		$octave.setAttribute("index", index + this.rootOctave);
		this.showOctaves && $octave.setAttribute("show-info", true);
		this.showNotes && $octave.setAttribute("show-notes", true);
		this.convention && $octave.setAttribute("convention", this.convention);
		this.hasAttribute("names") && $octave.setAttribute("names", this.getAttribute("names"));
		return $octave;
	}
}
