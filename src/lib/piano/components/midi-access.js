/*
  One Web MIDI connection for the whole page, shared by every <piano-layout
  input-midi> and the <piano-midi> settings.

  - Never asks for permission on its own: connect() does, from a tap.
    If the browser already granted MIDI, it connects by itself.
  - Hot plugging: inputs that come and go are picked up; with "all" selected
    a new keyboard plays at once.
  - A keyboard unplugged (or deselected) mid-note gets its held notes and
    pedal released, so nothing hangs.

  Events on `midiAccess` (an EventTarget):
  - "change": state, inputs, outputs or the selected input changed
  - "message": detail { data: Uint8Array, input: { id, name }, synthetic? }
    clock and active sensing are dropped here
*/
import { device, setDevice } from "../../store/device.js";
// the ports you picked, kept on this device only (midiIn, midiOut)
const read = () => {
	const d = device();
	return { input: d.midiIn, output: d.midiOut };
};
const write = (v) => setDevice({ ...("input" in v ? { midiIn: v.input } : {}), ...("output" in v ? { midiOut: v.output } : {}) });

class MidiAccess extends EventTarget {
	constructor() {
		super();
		this.supported = typeof navigator !== "undefined" && typeof navigator.requestMIDIAccess === "function";
		// unsupported | idle | pending | denied | failed | ready
		this.state = this.supported ? "idle" : "unsupported";
		this.access = null;
		this.error = null;
		const saved = typeof localStorage !== "undefined" ? read() : {};
		this.selected = saved.input || "all"; // "all", "none", or an input name
		this.outputName = saved.output || "";
		this._held = new Map(); // input id -> Set of "channel:note"
		this._pedal = new Map(); // input id -> Set of channels with the pedal down
		this._attached = new Map(); // input id -> MIDIInput
		this._onMessage = this.onMessage.bind(this);
		if (this.supported) this.autoConnect();
	}
	get inputs() {
		return this.access ? [...this.access.inputs.values()].filter((i) => i.state !== "disconnected") : [];
	}
	get outputs() {
		return this.access ? [...this.access.outputs.values()].filter((o) => o.state !== "disconnected") : [];
	}
	get output() {
		return this.outputName ? this.outputs.find((o) => o.name === this.outputName) || null : null;
	}
	async autoConnect() {
		try {
			const p = await navigator.permissions?.query({ name: "midi" });
			if (p?.state === "granted") this.connect();
		} catch (e) {}
	}
	/* call from a user gesture: may show the browser's permission prompt */
	async connect() {
		if (!this.supported) return this;
		if (this.access || this.state === "pending") return this;
		this.set("pending");
		try {
			this.access = await navigator.requestMIDIAccess({ sysex: false });
			this.access.addEventListener("statechange", () => this.sync());
			this.sync();
			this.set("ready");
		} catch (e) {
			this.error = e;
			// say what went wrong instead of quietly going back to "idle"
			this.set(e?.name === "SecurityError" || e?.name === "NotAllowedError" ? "denied" : "failed");
		}
		return this;
	}
	set(state) {
		this.state = state;
		this.dispatchEvent(new Event("change"));
	}
	select(name) {
		this.selected = name || "all";
		write({ input: this.selected });
		this.sync();
	}
	selectOutput(name) {
		this.outputName = name || "";
		write({ output: this.outputName });
		this.dispatchEvent(new Event("change"));
	}
	wants(input) {
		return this.selected === "all" || this.selected === input.name;
	}
	/* attach to the inputs we listen to, let go of the others */
	sync() {
		const live = new Map(this.inputs.filter((i) => this.wants(i)).map((i) => [i.id, i]));
		for (const [id, input] of this._attached) {
			if (live.has(id)) continue;
			input.removeEventListener("midimessage", this._onMessage);
			this._attached.delete(id);
			this.releaseInput(input);
		}
		for (const [id, input] of live) {
			if (this._attached.has(id)) continue;
			input.addEventListener("midimessage", this._onMessage);
			this._attached.set(id, input);
		}
		this.dispatchEvent(new Event("change"));
	}
	onMessage(e) {
		const data = e.data;
		if (!data || !data.length || data[0] >= 0xf8) return; // clock, active sensing
		const input = e.currentTarget || e.target;
		this.track(input.id, data);
		this.emit(data, input);
	}
	emit(data, input, synthetic = false) {
		this.dispatchEvent(new CustomEvent("message", { detail: { data, input: { id: input.id, name: input.name }, synthetic } }));
	}
	/* remember what each input holds down, to let go if it disappears */
	track(id, data) {
		const type = data[0] & 0xf0, ch = data[0] & 0x0f;
		if (type === 0x90 || type === 0x80) {
			const held = this._held.get(id) || this._held.set(id, new Set()).get(id);
			if (type === 0x90 && data[2] > 0) held.add(`${ch}:${data[1]}`);
			else held.delete(`${ch}:${data[1]}`);
		} else if (type === 0xb0 && data[1] === 64) {
			const pedal = this._pedal.get(id) || this._pedal.set(id, new Set()).get(id);
			data[2] >= 64 ? pedal.add(ch) : pedal.delete(ch);
		}
	}
	releaseInput(input) {
		for (const key of this._held.get(input.id) || []) {
			const [ch, note] = key.split(":").map(Number);
			this.emit(new Uint8Array([0x80 | ch, note, 0]), input, true);
		}
		for (const ch of this._pedal.get(input.id) || []) this.emit(new Uint8Array([0xb0 | ch, 64, 0]), input, true);
		this._held.delete(input.id);
		this._pedal.delete(input.id);
	}
	send(bytes) {
		try { this.output?.send(bytes); } catch (e) {}
	}
}

/* one per page, also across module copies */
const KEY = Symbol.for("org.internet4000.ostinato.midi-access");
const midiAccess = globalThis[KEY] || (globalThis[KEY] = typeof window === "undefined" ? null : new MidiAccess());

export { midiAccess, MidiAccess };
