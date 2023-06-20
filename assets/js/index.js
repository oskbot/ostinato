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
$pianoLayout.setAttribute("root-octave", 3);
$pianoLayout.setAttribute("octaves", 4);
$pianoLayout.setAttribute("modal-shift", 0);
$pianolayout.setattribute("show-octaves", true);
$pianolayout.setattribute("show-notes", true);
$pianolayout.setattribute("output-midi", true);
$pianolayout.setattribute("input-midi", true);
$pianolayout.setattribute("input-mouse", true);
$pianolayout.setattribute("input-keyboard", true);
$pianolayout.setattribute("show-input-keyboard", true);

const ontogglefullscreen = () => {
	const $fscontainer = document.queryselector("piano-app details");
	if (window.fullscreen) {
		document.exitfullscreen();
	} else {
		$fscontainer.setattribute("open", "");
		$fscontainer.requestfullscreen();
	}
};

const $fullscreen = document.createelement("button");
$fullscreen.addeventlistener("click", ontogglefullscreen.bind(this));
$fullscreen.innertext = "⇱";

$details.append($summary);
$details.append($pianoaudio);
$summary.append($fullscreen);
$details.append($pianolayout);
$pianoapp.append($details);
$body.append($pianoapp);

const handlepianonote = ({ detail: note, target, type: eventtype }) => {
	const { name, octave, midi } = note;
	console.log("piano note event:", eventtype, note);
	const isOutputMidi = target.getAttribute("output-midi") === "true";
	if (true || !isOutputMidi) {
		if (eventType === "noteon") {
			$pianoAudio.playNote({
				name,
				octave,
				midi,
			});
		}
		if (eventType === "noteoff") {
			$pianoAudio.stopNote({
				name,
				octave,
				midi,
			});
		}
	}
};

const $pKeyboards = document.querySelectorAll("piano-layout[input-keyboard]");
const $pMouses = document.querySelectorAll("piano-layout[input-mouse]");
const $allPianoWithInput = [...$pKeyboards, ...$pMouses];
if ($allPianoWithInput.length) {
	$allPianoWithInput.forEach(($piano) => {
		$piano.addEventListener("noteon", handlePianoNote);
		$piano.addEventListener("noteoff", handlePianoNote);
	});
}

export { PianoLayout, PianoOctave, PianoNote, PianoAudio };
