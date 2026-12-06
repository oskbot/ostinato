import { midiAccess } from "./midi-access.js";
import { MIDI_NOTES_MAP } from "../midi-gm.js";

/*
  <piano-midi> pick the MIDI keyboard that plays the <piano-layout input-midi>s
  of the page, and see that it arrives.

  No attributes to set. It reflects:
  - state: "unsupported" (no Web MIDI, as on iPhone and iPad), "idle" (not
    asked yet), "pending", "denied", "ready"
  - inputs: how many MIDI inputs are plugged in
  - pedal: while the sustain pedal is down

  Inside: <p name="status">, <button name="connect">, <select name="input">,
  <select name="output">, <output name="last"> (last note and its velocity).

  Events: midi:change { state, inputs: [names], input, output } when any of
  it changes (plugging, unplugging, picking).
*/
export default class PianoMidi extends HTMLElement {
	constructor() {
		super();
		this.update = this.update.bind(this);
		this.onMessage = this.onMessage.bind(this);
	}
	connectedCallback() {
		if (!this.$status) {
			this.innerHTML = `
				<p name="status" role="status"></p>
				<button name="connect" type="button">Use a MIDI keyboard</button>
				<label name="input">Input <select name="input"></select></label>
				<label name="output">Output <select name="output"></select></label>
				<output name="last" aria-live="off"></output>`;
			this.$status = this.querySelector('p[name="status"]');
			this.$connect = this.querySelector('button[name="connect"]');
			this.$input = this.querySelector('select[name="input"]');
			this.$output = this.querySelector('select[name="output"]');
			this.$last = this.querySelector('output[name="last"]');
			this.$connect.addEventListener("click", () => midiAccess?.connect());
			this.$input.addEventListener("change", () => midiAccess.select(this.$input.value));
			this.$output.addEventListener("change", () => midiAccess.selectOutput(this.$output.value));
		}
		midiAccess?.addEventListener("change", this.update);
		midiAccess?.addEventListener("message", this.onMessage);
		this.update();
	}
	disconnectedCallback() {
		midiAccess?.removeEventListener("change", this.update);
		midiAccess?.removeEventListener("message", this.onMessage);
	}
	update() {
		const m = midiAccess;
		const state = m ? m.state : "unsupported";
		const inputs = m ? m.inputs : [];
		const outputs = m ? m.outputs : [];
		this.setAttribute("state", state);
		this.setAttribute("inputs", inputs.length);
		this.$connect.hidden = !["idle", "denied", "failed"].includes(state);
		this.$input.parentElement.hidden = state !== "ready" || !inputs.length;
		this.$output.parentElement.hidden = state !== "ready" || !outputs.length;
		this.$status.textContent = this.statusText(state, inputs);
		const opts = (sel, first, list, current, last = []) => {
			const html = [first, ...list.map((p) => [p.name, p.name]), ...last]
				.map(([v, t]) => `<option value="${escape(v)}"${v === current ? " selected" : ""}>${escape(t)}</option>`)
				.join("");
			if (sel.innerHTML !== html) sel.innerHTML = html;
		};
		const picked = m?.selected || "all";
		// keep a saved keyboard in the list while it's unplugged, so the choice isn't lost
		const listed = picked !== "all" && picked !== "none" && !inputs.some((i) => i.name === picked) ? [...inputs, { name: picked }] : inputs;
		opts(this.$input, ["all", inputs.length > 1 ? "All keyboards" : "Any keyboard"], listed, picked, [["none", "None"]]);
		opts(this.$output, ["", "None"], outputs, m?.outputName || "");
		this.dispatchEvent(new CustomEvent("midi:change", { bubbles: true, detail: { state, inputs: inputs.map((i) => i.name), input: picked, output: m?.outputName || "" } }));
	}
	statusText(state, inputs) {
		switch (state) {
			case "unsupported":
				return "This browser can't use a MIDI keyboard: it has no Web MIDI. On iPhone and iPad no browser has it. Chrome, Edge, Firefox or Opera on a computer or Android do. The keys on screen and your computer keys play here as always.";
			case "idle":
				return "Plug in a MIDI keyboard to play the keys below with it.";
			case "pending":
				// Firefox can sit here without asking: its question hides behind an icon in the address bar
				clearTimeout(this._slow);
				this._slow = setTimeout(() => {
					if (midiAccess.state === "pending") this.$status.textContent = "Still waiting. No question showed up? Look for a small icon at the left of the address bar and allow MIDI there. Firefox may refuse MIDI on shared addresses like github.io; Chrome or Edge work.";
				}, 6000);
				return "Waiting for the browser to allow MIDI…";
			case "denied":
				return "MIDI was not allowed. Allow it for this site in the browser's settings, then try again. Firefox asks you to add a small site permission add-on first.";
			case "failed":
				// Chrome on Linux: it couldn't open the ALSA sequencer, /dev/snd/seq
				if (midiAccess.error?.name === "InvalidStateError" && /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent))
					return "The browser couldn't reach the computer's MIDI system. Ubuntu's Chromium or Firefox is a Snap: run sudo snap connect chromium:alsa (or firefox:alsa). Otherwise run sudo modprobe snd-seq. Then quit the browser completely and open it again.";
				return `The browser couldn't open MIDI (${midiAccess.error?.name || "error"}: ${midiAccess.error?.message || "no reason given"}).`;
			default: {
				if (!inputs.length) return "MIDI is on, but the browser sees no keyboard. Plug one in and it shows up here. On Linux, a browser installed as a Flatpak or Snap can't see MIDI devices.";
				const sel = midiAccess.selected;
				if (sel === "none") return "MIDI keyboards are ignored.";
				if (sel !== "all" && !inputs.some((i) => i.name === sel)) return `${sel} is unplugged. Plug it back in, or pick another.`;
				return `Playing from ${sel === "all" ? inputs.map((i) => i.name).join(", ") : sel}.`;
			}
		}
	}
	onMessage({ detail: { data } }) {
		const type = data[0] & 0xf0;
		if (type === 0x90 && data[2] > 0) {
			const n = MIDI_NOTES_MAP[data[1]];
			this.$last.textContent = `${n ? n.name : data[1]} · velocity ${data[2]}`;
		} else if (type === 0xb0 && data[1] === 64) {
			this.toggleAttribute("pedal", data[2] >= 64);
		}
	}
}
const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
