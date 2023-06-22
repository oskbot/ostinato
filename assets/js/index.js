import PianoLayout from "./components/piano-layout.js";
import PianoOctave from "./components/piano-octave.js";
import PianoNote from "./components/piano-note.js";
import PianoAudio from "./components/piano-audio.js";
import PianoMidi from "./components/piano-midi.js";
import PianoVst from "./components/piano-vst.js";
import PianoApp from "./components/piano-app.js";
import MidiSequencer from "./components/midi-sequencer.js";
import MidiStep from "./components/midi-step.js";

console.log("Piano!");
const $body = document.querySelector("body");
const $pianoApp = document.createElement("piano-app");
$body.append($pianoApp);

export {
	PianoLayout,
	PianoOctave,
	PianoNote,
	PianoAudio,
	PianoMidi,
	PianoVst,
	PianoApp,
	MidiSequencer,
};
