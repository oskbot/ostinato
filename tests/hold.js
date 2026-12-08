import test from "ava";

/* the dock's real <piano-layout>, <piano-vst> and holdNotes, wired together
   without a browser: events and the synth are recorded */
const attrs = new WeakMap();
globalThis.HTMLElement = class {
	getAttribute(k) {
		return attrs.get(this)?.[k] ?? null;
	}
	setAttribute(k, v) {
		attrs.set(this, { ...attrs.get(this), [k]: String(v) });
	}
	hasAttribute(k) {
		return this.getAttribute(k) !== null;
	}
	querySelector() {
		return null;
	}
	dispatchEvent(e) {
		this.onevent?.(e);
		return true;
	}
};
globalThis.CustomEvent = class {
	constructor(type, o) {
		this.type = type;
		this.detail = o?.detail;
	}
};
// the page's one MIDI output, as midi-access.js finds it
const sent = [];
globalThis[Symbol.for("org.internet4000.ostinato.midi-access")] = { send: (bytes) => sent.push(bytes.join(" ")) };
const { default: PianoLayout } = await import("../src/lib/piano/components/piano-layout.js");
const { default: PianoVst } = await import("../src/lib/piano/components/piano-vst.js");
const { holdNotes, default: PianoApp } = await import("../src/lib/piano/components/piano-app.js");
const { MIDI_NOTES_MAP } = await import("../src/lib/piano/midi-gm.js");

function dock() {
	const layout = new PianoLayout();
	const vst = new PianoVst();
	const events = []; // what a lesson hears: [type, midi, "demo" | "you"]
	const audio = []; // what the synth is told: [on | off | raw, midi]
	vst.$pianoLayout = layout;
	vst.$pianoAudio = {
		playNote: (n) => audio.push(["on", n.midi]),
		stopNote: (n) => audio.push(["off", n.midi]),
	};
	layout.onevent = (e) => {
		events.push([e.type, e.detail.midi, e.detail.demo ? "demo" : "you"]);
		vst.onNote({ type: e.type, target: layout, detail: e.detail });
	};
	const holds = new Map();
	const finger = (id, midi) => layout.press(`pointer:${id}`, MIDI_NOTES_MAP[midi], { kind: "pointer" });
	const lift = (id) => layout.release(`pointer:${id}`);
	const take = () => [events.splice(0), audio.splice(0)];
	return { layout, vst, holds, events, audio, finger, lift, take, hold: (owner, midi) => holdNotes(layout, holds, owner, midi) };
}

test("a hold presses its notes as a demo, and midi: [] lets them all go", (t) => {
	const d = dock();
	d.hold("tone-shift", [60, 64, 67]);
	t.deepEqual(d.take(), [
		[["noteon", 60, "demo"], ["noteon", 64, "demo"], ["noteon", 67, "demo"]],
		[["on", 60], ["on", 64], ["on", 67]],
	]);
	d.hold("tone-shift", []);
	t.deepEqual(d.take()[1], [["off", 60], ["off", 64], ["off", 67]]);
	t.is(d.holds.size, 0);
	t.is(d.layout._held.size, 0);
});

test("a new shape changes only what changed: common voices ring on, unstruck", (t) => {
	const d = dock();
	d.hold("tone-shift", [60, 64, 67]); // C E G
	d.take();
	d.hold("tone-shift", [60, 65, 69]); // C F A: C stays
	const [events, audio] = d.take();
	t.deepEqual(audio, [["off", 64], ["off", 67], ["on", 65], ["on", 69]]);
	t.false(events.some(([, m]) => m === 60));
	// the same shape again is nothing at all
	d.hold("tone-shift", [69, 60, 65]);
	t.deepEqual(d.take(), [[], []]);
});

test("the owner can be an element; two owners don't cut each other's shared key", (t) => {
	const d = dock();
	const a = {};
	const b = {};
	d.hold(a, [60, 64]);
	d.hold(b, [64, 67]);
	d.take();
	d.hold(a, []);
	t.deepEqual(d.take()[1], [["off", 60]]); // 64 still held by b
	d.hold(b, []);
	t.deepEqual(d.take()[1], [["off", 64], ["off", 67]]);
});

test("your finger on a key a demo holds is heard by lessons, and lifting it doesn't stop the demo", (t) => {
	const d = dock();
	d.hold("tone-shift", [60, 64, 67]);
	d.take();
	d.finger(1, 64);
	t.deepEqual(d.take(), [[["noteon", 64, "you"]], [["on", 64]]]); // struck again
	d.lift(1);
	t.deepEqual(d.take(), [[["noteoff", 64, "you"]], []]); // the demo's E rings on
	d.hold("tone-shift", []);
	t.deepEqual(d.take()[1], [["off", 60], ["off", 64], ["off", 67]]);
});

test("a demo letting go doesn't cut the key you hold", (t) => {
	const d = dock();
	d.finger(1, 64);
	d.hold("tone-shift", [60, 64]);
	t.deepEqual(d.take()[0], [["noteon", 64, "you"], ["noteon", 60, "demo"], ["noteon", 64, "demo"]]);
	d.hold("tone-shift", []);
	t.deepEqual(d.take(), [[["noteoff", 60, "demo"], ["noteoff", 64, "demo"]], [["off", 60]]]);
	d.lift(1);
	t.deepEqual(d.take(), [[["noteoff", 64, "you"]], [["off", 64]]]);
});

test("a MIDI keyboard's raw note off doesn't stop the demo on that key", (t) => {
	const d = dock();
	const raw = [];
	d.vst.$pianoAudio.midiMessage = (data) => raw.push([...data]);
	d.hold("tone-shift", [60]);
	d.take();
	const midi = (data) => d.vst.onMidi({ target: d.layout, detail: { data } });
	midi([0x90, 60, 90]);
	midi([0x80, 60, 0]);
	t.deepEqual(raw, [[0x90, 60, 90]]); // the off is held back: the demo still holds C
	midi([0x90, 62, 90]);
	midi([0x90, 62, 0]); // velocity 0 is an off too, and nothing holds D
	t.deepEqual(raw.slice(1), [[0x90, 62, 90], [0x90, 62, 0]]);
});

test("a key the dock let go of meanwhile sounds again with the next shape", (t) => {
	const d = dock();
	d.hold("tone-shift", [60, 64]);
	d.layout.releaseAll(); // the keys folded, say
	d.take();
	d.hold("tone-shift", [60, 65]);
	t.deepEqual(d.take()[1], [["on", 60], ["on", 65]]);
});

test("the window losing focus lets go of your keys, not of a hold", (t) => {
	const d = dock();
	d.hold("tone-shift", [60]);
	d.finger(1, 67);
	d.take();
	d.layout.onHide({ type: "blur" });
	t.deepEqual(d.take()[1], [["off", 67]]);
	t.true([...d.layout._held.keys()].some((s) => s.startsWith("hold:")));
});

test("the MIDI output gets its note off when a MIDI key outlasts the demo that started the note", (t) => {
	const d = dock();
	d.layout.setAttribute("output-midi", "true");
	sent.length = 0;
	d.hold("tone-shift", [60]);
	d.layout.press("midi:in:0:60", MIDI_NOTES_MAP[60], { velocity: 90, shift: false, kind: "midi" });
	d.hold("tone-shift", []); // the demo lifts first: the MIDI key still sounds
	t.deepEqual(sent, ["144 60 100"]);
	d.layout.release("midi:in:0:60");
	t.deepEqual(sent, ["144 60 100", "128 60 0"]);
	// a MIDI key alone is never echoed back to the output
	d.layout.press("midi:in:0:62", MIDI_NOTES_MAP[62], { velocity: 90, shift: false, kind: "midi" });
	d.layout.release("midi:in:0:62");
	t.is(sent.length, 2);
});

/* the dock itself, without its DOM: what folded does and where the keys go */
function app(folded) {
	const calls = [];
	const d = dock();
	const a = { $layout: d.layout, _holds: new Map(), folded };
	a.hasAttribute = (k) => k === "folded" && a.folded;
	a.removeAttribute = (k) => k === "folded" && ((a.folded = false), calls.push("unfold"));
	a.view = (midi) => calls.push(`view ${midi.join(" ")}`);
	for (const m of ["show", "hold"]) a[m] = (...args) => PianoApp.prototype[m].apply(a, args);
	globalThis.requestAnimationFrame = (fn) => fn();
	return { a, calls, d };
}

test("holding notes never opens or moves the dock", (t) => {
	const { a, calls, d } = app(true);
	PianoApp.prototype.playNotes.call(a, { midi: [60, 64, 67], hold: a });
	t.deepEqual(calls, []);
	t.true(a.folded);
	t.is(d.take()[1].length, 3); // and still sounds
});

test("notes:show with unfold: false moves the keys but leaves a folded dock folded", (t) => {
	const { a, calls } = app(true);
	a.show([57, 60], { unfold: false });
	t.deepEqual(calls, ["view 57 60"]);
	t.true(a.folded);
	a.show([57, 60]); // as before: open, then move
	t.deepEqual(calls, ["view 57 60", "unfold", "view 57 60"]);
});

test("stopNote without a source stops code's note, not your finger or a hold", (t) => {
	const d = dock();
	d.finger(1, 60);
	d.layout.playNote({ midi: 60 }); // api:60, a demo-less note from code
	d.take();
	d.layout.stopNote({ midi: 60 });
	t.true(d.layout._held.has("pointer:1"));
	t.false(d.layout._held.has("api:60"));
});
