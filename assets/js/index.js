import PianoLayout from "./components/piano-layout.js";
import PianoOctave from "./components/piano-octave.js";
import PianoNote from "./components/piano-note.js";
import PianoAudio from "./components/piano-audio.js";

console.log("Piano!");
const $body = document.querySelector("body");
const $pianoApp = document.createElement("piano-app");
const $details = document.createElement("details");
const $summary = document.createElement("summary");
$summary.innerText = "🎹";
const $pianoAudio = document.createElement("piano-audio");
$details.append($summary);
$details.append($pianoAudio);
$pianoApp.append($details);
$body.append($pianoApp);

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
if ($pianoWithKeyboardCtrl) {
	$pianoWithKeyboardCtrl.addEventListener("note", handlePianoNote);
}
