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
$pianoLayout.setAttribute("show-octaves", true);
$pianoLayout.setAttribute("show-notes", true);
$pianoLayout.setAttribute("output-midi", true);
$pianoLayout.setAttribute("input-midi", true);
$pianoLayout.setAttribute("input-midi-clock", true);
$pianoLayout.setAttribute("input-mouse", true);
$pianoLayout.setAttribute("input-keyboard", true);
$pianoLayout.setAttribute("show-input-keyboard", true);

const onToggleFullscreen = () => {
	const $fsContainer = document.querySelector("piano-app details");
	if (window.fullScreen) {
		document.exitFullscreen();
	} else {
		$fsContainer.setAttribute("open", "");
		$fsContainer.requestFullscreen();
	}
};

const $fullscreen = document.createElement("button");
$fullscreen.addEventListener("click", onToggleFullscreen.bind(this));
$fullscreen.innerText = "⇱";

$details.append($summary);
$details.append($pianoAudio);
$summary.append($fullscreen);
$details.append($pianoLayout);
$pianoApp.append($details);
$body.append($pianoApp);

const handlePianoNote = ({ detail: note, target, type: eventType }) => {
	const { name, octave, midi } = note;
	console.log("Piano note event:", eventType, note);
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

const handleSustainPedal = ({ type: eventType }) => {
	if (eventType === "sustainon") {
		$pianoAudio.sustainOn();
	}
	if (eventType === "sustainoff") {
		$pianoAudio.sustainOff();
	}
};

const $pKeyboards = document.querySelectorAll("piano-layout[input-keyboard]");
const $pMouses = document.querySelectorAll("piano-layout[input-mouse]");
const $allPianoWithInput = [...$pKeyboards, ...$pMouses];
if ($allPianoWithInput.length) {
	$allPianoWithInput.forEach(($piano) => {
		$piano.addEventListener("noteon", handlePianoNote);
		$piano.addEventListener("noteoff", handlePianoNote);
		$piano.addEventListener("sustainon", handleSustainPedal);
		$piano.addEventListener("sustainoff", handleSustainPedal);
	});
}

export { PianoLayout, PianoOctave, PianoNote, PianoAudio };
