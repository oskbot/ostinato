import PianoLayout from "./components/piano-layout.js";
import PianoOctave from "./components/piano-octave.js";
import PianoNote from "./components/piano-note.js";
import PianoAudio from "./components/piano-audio.js";

console.log("Piano!");
const $pianoAudio = document.createElement("piano-audio");
const $body = document.querySelector("body");
$body.append($pianoAudio);

const handlePianoNote = ({ detail }) => {
	const { note, octave } = detail;
	console.log("Piano note event:", note, octave);
	$pianoAudio.playNote({
		note,
		octave,
	});
};

const $pianoWithKeyboardCtrl = document.querySelector(
	"piano-layout[input-keyboard][input-mouse]"
);
$pianoWithKeyboardCtrl.addEventListener("note", handlePianoNote);
