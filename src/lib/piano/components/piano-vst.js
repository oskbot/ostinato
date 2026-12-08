/*
  <piano-vst> the instrument: a <piano-layout> wired to a <piano-audio> synth,
  with <piano-midi> for picking a MIDI keyboard.

  Keys played on screen, on the computer keyboard or from code reach the synth
  as playNote / stopNote. A MIDI keyboard's raw messages go to the synth's
  midiMessage() when it has one (velocity, pedal, program, pitch bend all
  in one place), else as notes and sustain.

  quiet: what you play yourself stays silent (a MIDI keyboard with its own
  speaker); demos and the band still sound.

  The synth hears a note before anything else on the page does: it listens
  on window, in the capture phase, ahead of lessons listening on document.

  A key can sound for a demo and for you at once (each with its own noteon,
  see piano-layout): it rings until both have let go, and you striking it
  strikes it again.
*/
const WAKE = ["pointerdown", "touchend", "keydown"];
export default class PianoVst extends HTMLElement {
	constructor() {
		super();
		this.onNote = this.onNote.bind(this);
		this.onMidi = this.onMidi.bind(this);
		this.onSustain = this.onSustain.bind(this);
		this.onFirstTouch = this.onFirstTouch.bind(this);
		this._pedal = false; // sustain pedal down (when the synth takes notes, not MIDI)
		this._sustained = new Map(); // midi -> note let go while the pedal is down
		this._on = new Map(); // "channel:midi" -> Set of who sounds it: "demo", "you"
	}
	/* who sounds a key: on adds, off takes away; answers whether the key still sounds */
	sounds(channel, midi, who, on) {
		const key = `${channel || 0}:${midi}`;
		const set = this._on.get(key) || new Set();
		on ? set.add(who) : set.delete(who);
		set.size ? this._on.set(key, set) : this._on.delete(key);
		return set.size > 0;
	}
	get audioTakesMidi() {
		return typeof this.$pianoAudio?.midiMessage === "function";
	}
	onNote({ type, target, detail }) {
		if (target !== this.$pianoLayout || !detail) return;
		// a MIDI keyboard's notes already reached the synth as raw bytes
		if (detail.source === "midi" && this.audioTakesMidi) return;
		if (this.hasAttribute("quiet") && !detail.demo && type === "noteon") return;
		const { name, octave, midi, velocity, channel } = detail;
		const note = { name, octave, midi, velocity, channel };
		const audio = this.$pianoAudio;
		// the other one still holds it: let it ring
		if (this.sounds(channel, midi, detail.demo ? "demo" : "you", type === "noteon") && type === "noteoff") return;
		if (type === "noteon") {
			// struck again under the pedal: end the ringing one first
			if (this._sustained.delete(midi)) audio.stopNote(note);
			audio.playNote(note);
		} else if (this._pedal) {
			this._sustained.set(midi, note);
		} else {
			audio.stopNote(note);
		}
	}
	onMidi({ target, detail }) {
		if (target !== this.$pianoLayout || !this.audioTakesMidi || this.hasAttribute("quiet")) return;
		const [status = 0, d1, d2] = detail.data || [];
		const type = status & 0xf0;
		if (type === 0x90 || type === 0x80) {
			const on = type === 0x90 && d2 > 0;
			// a MIDI key let go where a demo still holds it: the demo rings on
			if (this.sounds(status & 0x0f, d1, "you", on) && !on) return;
		}
		this.$pianoAudio.midiMessage(detail.data);
	}
	/* the pedal, for a synth that only takes notes: hold back note offs until it lifts */
	onSustain({ type, target }) {
		if (target !== this.$pianoLayout || this.audioTakesMidi) return;
		this._pedal = type === "sustainon";
		if (!this._pedal) this.releaseSustained();
	}
	releaseSustained() {
		for (const note of this._sustained.values()) this.$pianoAudio.stopNote(note);
		this._sustained.clear();
	}
	/* browsers start audio suspended until a gesture: wake it on the first touch
	   anywhere on the page (a scroll, a tap on a lesson), so by the time a finger
	   reaches the keys the sound is already awake. Also after coming back to the
	   tab, when phones suspend it. */
	onFirstTouch() {
		const ctx = this.$pianoAudio?.audioContext;
		if (ctx && ctx.state !== "running") ctx.resume?.();
	}
	/* stop everything, held notes and pedal included */
	panic() {
		this.$pianoLayout?.releaseAll();
		this._on.clear();
		this._pedal = false;
		this.releaseSustained();
		const audio = this.$pianoAudio;
		if (!audio) return;
		if (typeof audio.allNotesOff === "function") audio.allNotesOff();
		else if (this.audioTakesMidi) for (let ch = 0; ch < 16; ch++) audio.midiMessage(new Uint8Array([0xb0 | ch, 123, 0]));
	}
	connectedCallback() {
		if (!this.$pianoLayout) {
			this.$pianoAudio = this.querySelector("piano-audio") || document.createElement("piano-audio");
			this.$pianoMidi = this.querySelector("piano-midi") || document.createElement("piano-midi");
			this.$pianoLayout = this.querySelector("piano-layout") || this.createPianoLayout();
			this.append(this.$pianoAudio, this.$pianoMidi, this.$pianoLayout);
		}
		for (const t of ["noteon", "noteoff"]) window.addEventListener(t, this.onNote, true);
		window.addEventListener("midimessage", this.onMidi, true);
		for (const t of ["sustainon", "sustainoff"]) window.addEventListener(t, this.onSustain, true);
		for (const t of WAKE) window.addEventListener(t, this.onFirstTouch, true);
		document.addEventListener("visibilitychange", this.onFirstTouch);
		// iPhone: play through the silent switch, like a music app, not like a ringtone
		try {
			if (navigator.audioSession) navigator.audioSession.type = "playback";
		} catch (e) {}
	}
	disconnectedCallback() {
		for (const t of ["noteon", "noteoff"]) window.removeEventListener(t, this.onNote, true);
		window.removeEventListener("midimessage", this.onMidi, true);
		for (const t of ["sustainon", "sustainoff"]) window.removeEventListener(t, this.onSustain, true);
		for (const t of WAKE) window.removeEventListener(t, this.onFirstTouch, true);
		document.removeEventListener("visibilitychange", this.onFirstTouch);
	}
	createPianoLayout() {
		const $l = document.createElement("piano-layout");
		const attrs = {
			"root-octave": 4,
			octaves: 2,
			"show-notes": true,
			"output-midi": true,
			"input-midi": true,
			"input-mouse": true,
			"input-keyboard": true,
		};
		for (const [k, v] of Object.entries(attrs)) $l.setAttribute(k, v);
		return $l;
	}
}
