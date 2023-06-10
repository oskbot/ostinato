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
const $pianoLayout = document.createElement("piano-layout");
$pianoLayout.setAttribute("root-octave", 0);
$pianoLayout.setAttribute("octaves", 9);
$pianoLayout.setAttribute("show-octaves", true);
$pianoLayout.setAttribute("show-notes", true);
$pianoLayout.setAttribute("input-mouse", true);
$pianoLayout.setAttribute("input-keyboard", true);
$pianoLayout.setAttribute("show-input-keyboard", true);

$details.append($summary);
$details.append($pianoAudio);
$details.append($pianoLayout);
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

const $pKeyboards = document.querySelectorAll("piano-layout[input-keyboard]");
const $pMouses = document.querySelectorAll("piano-layout[input-mouse]");
const $allPianoWithInput = [...$pKeyboards, ...$pMouses];
if ($allPianoWithInput.length) {
	$allPianoWithInput.forEach(($piano) => {
		$piano.addEventListener("note", handlePianoNote);
	});
}
