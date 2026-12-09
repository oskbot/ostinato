import { midiAccess } from "./midi-access.js";
import { MIDI_NOTES_MAP } from "../midi-gm.js";
import { ui } from "../../i18n/index.js";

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
				<button name="connect" type="button"></button>
				<label name="input"><span></span> <select name="input"></select></label>
				<label name="output"><span></span> <select name="output"></select></label>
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
		document.addEventListener("lang:change", this.update);
		midiAccess?.addEventListener("change", this.update);
		midiAccess?.addEventListener("message", this.onMessage);
		this.update();
	}
	disconnectedCallback() {
		document.removeEventListener("lang:change", this.update);
		midiAccess?.removeEventListener("change", this.update);
		midiAccess?.removeEventListener("message", this.onMessage);
	}
	update() {
		const m = midiAccess;
		const state = m ? m.state : "unsupported";
		const inputs = m ? m.inputs : [];
		const outputs = m ? m.outputs : [];
		this.$connect.textContent = ui("midi_use");
		this.$input.previousElementSibling.textContent = ui("midi_input");
		this.$output.previousElementSibling.textContent = ui("midi_output");
		this.setAttribute("state", state);
		this.setAttribute("inputs", inputs.length);
		const mode = this.getAttribute("mode");
		const hasOut = state === "ready" && outputs.length > 0;
		this.toggleAttribute("has-output", hasOut);
		this.$status.hidden = mode === "out";
		this.$connect.hidden = mode === "out" || !["idle", "denied", "failed"].includes(state);
		this.$input.parentElement.hidden = mode === "out" || state !== "ready" || !inputs.length;
		this.$output.parentElement.hidden = mode === "in" || !hasOut;
		this.$last.hidden = mode === "out";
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
		opts(this.$input, ["all", ui(inputs.length > 1 ? "midi_all" : "midi_any")], listed, picked, [["none", ui("none")]]);
		opts(this.$output, ["", ui("none")], outputs, m?.outputName || "");
		this.dispatchEvent(new CustomEvent("midi:change", { bubbles: true, detail: { state, inputs: inputs.map((i) => i.name), input: picked, output: m?.outputName || "" } }));
	}
	statusText(state, inputs) {
		switch (state) {
			case "unsupported":
				return ui("midi_unsupported");
			case "idle":
				return ui("midi_idle");
			case "pending":
				// Firefox can sit here without asking: its question hides behind an icon in the address bar
				clearTimeout(this._slow);
				this._slow = setTimeout(() => {
					if (midiAccess.state === "pending") this.$status.textContent = ui("midi_slow");
				}, 6000);
				return ui("midi_pending");
			case "denied":
				return ui("midi_denied");
			case "failed":
				// Chrome on Linux: it couldn't open the ALSA sequencer, /dev/snd/seq
				if (midiAccess.error?.name === "InvalidStateError" && /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent))
					return ui("midi_snap");
				return ui("midi_failed", { error: `${midiAccess.error?.name || "Error"}: ${midiAccess.error?.message || ui("midi_no_reason")}` });
			default: {
				if (!inputs.length) return ui("midi_no_keyboard");
				const sel = midiAccess.selected;
				if (sel === "none") return ui("midi_ignored");
				if (sel !== "all" && !inputs.some((i) => i.name === sel)) return ui("midi_unplugged", { name: sel });
				return ui("midi_playing", { names: sel === "all" ? inputs.map((i) => i.name).join(", ") : sel });
			}
		}
	}
	onMessage({ detail: { data } }) {
		const type = data[0] & 0xf0;
		if (type === 0x90 && data[2] > 0) {
			const n = MIDI_NOTES_MAP[data[1]];
			this.$last.textContent = `${n ? n.name : data[1]} · ${ui("velocity", { n: data[2] })}`;
		} else if (type === 0xb0 && data[1] === 64) {
			this.toggleAttribute("pedal", data[2] >= 64);
			this.$last.dataset.pedal = ui("pedal");
		}
	}
}
const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
