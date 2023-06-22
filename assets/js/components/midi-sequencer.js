import MidiTrack from "./midi-track.js";
import MidiNote from "./midi-note.js";

// Default configurations
const MINUTES_IN_SECONDS = 60;
const MILLISECONDS_IN_SECONDS = 1000;
const DEFAULT_BPM = 60;
const CLOCK_RESOLUTION = 24;
const INITIAL_SEQUENCE_INDEX = 0;
const BPM_MIN = 1;
const BPM_MAX = 240;
const BPM_STEP = 1;
const DEFAULT_STEP = 0;
const DEFAULT_PROJECT = {
	backlink: "https://learningmusic.ableton.com/make-beats/beat-and-tempo.html",
	name: "idea_Thu_Jun_22_2023",
	tempo: 85,
	tracks: [
		{
			instrument: "Kit-Core 909",
			clip: {
				lengthInBeats: 4,
				notes: [
					{
						midi: 46,
						startInBeats: 3.5,
						durationInBeats: 0.25,
					},
					{
						midi: 42,
						startInBeats: 2.5,
						durationInBeats: 0.25,
					},
					{
						midi: 42,
						startInBeats: 1.5,
						durationInBeats: 0.25,
					},
					{
						midi: 42,
						startInBeats: 0.5,
						durationInBeats: 0.25,
					},
					{
						midi: 39,
						startInBeats: 3,
						durationInBeats: 0.25,
					},
					{
						midi: 39,
						startInBeats: 1,
						durationInBeats: 0.25,
					},
					{
						midi: 36,
						startInBeats: 3,
						durationInBeats: 0.25,
					},
					{
						midi: 36,
						startInBeats: 2,
						durationInBeats: 0.25,
					},
					{
						midi: 36,
						startInBeats: 1,
						durationInBeats: 0.25,
					},
					{
						midi: 36,
						startInBeats: 0,
						durationInBeats: 0.25,
					},
				],
			},
		},
	],
};
const DEFAULT_TRACK = DEFAULT_PROJECT.tracks[0];
const DEFAULT_HISTORY = [];

export default class MidiSequencer extends HTMLElement {
	static get observedAttributes() {
		return ["bpm", "is-playing", "current-step", "tracks"];
	}

	set bpm(val) {
		val = Number(val);
		if (!isNaN(val) && val >= BPM_MIN && val <= BPM_MAX) {
			this.setAttribute("bpm", val);
		} else {
			this.setAttribute("bpm", DEFAULT_BPM);
		}
	}

	get bpm() {
		let num = Number(this.getAttribute("bpm"));
		return isNaN(num) ? DEFAULT_BPM : num;
	}

	set tracks(val) {
		this.setAttribute("tracks", JSON.stringify(val));
	}

	get tracks() {
		return JSON.parse(this.getAttribute("tracks")) || [DEFAULT_TRACK];
	}

	get currentStep() {
		return parseInt(this.getAttribute("current-step")) || DEFAULT_STEP;
	}

	set currentStep(value) {
		this.setAttribute("current-step", value.toString());
	}

	get isPlaying() {
		return this.getAttribute("is-playing") === "true";
	}

	set isPlaying(bool) {
		if (bool) {
			this.setAttribute("is-playing", "true");
		} else {
			this.removeAttribute("is-playing");
		}
	}

	attributeChangedCallback(attrName, oldVal, newVal) {
		if (attrName === "current-step" && this.isPlaying) {
			/* otherwise updates all the time */
			return;
		}
		if (attrName === "bpm" && this.isPlaying) {
			this.stopClock();
			this.startClock();
		}
		if (attrName === "is-playing") {
			if (newVal === "true") {
				if (!this.isPlaying) {
					this.currentStep = DEFAULT_STEP;
					this.startClock();
				}
			} else {
				this.stopClock();
			}
		}
		this.render();
	}

	constructor() {
		super();
		this.initializeDefaultProperties();
	}

	initializeDefaultProperties() {
		this.isPlaying = false;
		this.clockInterval = null;
		this.clockResolution = CLOCK_RESOLUTION;
		this.currentStep = 0;
		this.currentTrackIndex = INITIAL_SEQUENCE_INDEX;
		this.bpm = DEFAULT_BPM;
		this.tracks = [DEFAULT_TRACK, DEFAULT_TRACK];
	}

	connectedCallback() {
		this.render();
	}

	disconnectedCallback() {
		this.stopClock();
	}

	togglePlayback() {
		if (this.isPlaying) {
			this.stopClock();
		} else {
			this.currentStep = 0;
			this.startClock();
		}
		this.isPlaying = !this.isPlaying;
		this.render();
	}

	advanceStep() {
		const track = this.tracks[this.currentTrackIndex];
		if (track) {
			this.sendNote();
			this.currentStep = (this.currentStep + 1) % track.clip.notes.length;
		}
	}

	sendNote() {
		const track = this.tracks[this.currentTrackIndex];
		const note = track.clip.notes[this.currentStep];
		if (note && note.midi) {
			console.log(
				`Sending note ${note.midi} with duration ${note.durationInBeats}`
			);
		}
	}

	startClock() {
		this.currentStep = DEFAULT_STEP;
		const intervalDuration =
			(MINUTES_IN_SECONDS / this.bpm / this.clockResolution) *
			MILLISECONDS_IN_SECONDS;
		this.clockInterval = setInterval(
			() => this.advanceStep(),
			intervalDuration
		);
	}

	stopClock() {
		clearInterval(this.clockInterval);
	}

	handleTrackChange(event) {
		const {
			detail: newTrack,
			target: { index },
		} = event;
		const updatedTracks = [...this.tracks];
		updatedTracks[index] = newTrack;
		this.tracks = updatedTracks;
	}

	addTrack(track) {
		const updatedTracks = [...this.tracks, track];
		this.tracks = updatedTracks;
		this.render();
	}

	exportSequencerProject() {
		const project = {
			name: `web_idea_${Date.now()}`,
			tempo: this.bpm,
			tracks: this.tracks,
		};
		return JSON.stringify(project);
	}

	importSequencerProject(json) {
		const { tempo, tracks } = JSON.parse(json) || DEFAULT_PROJECT;
		if (tempo) {
			this.bpm = tempo;
		}
		if (tracks) {
			this.tracks = tracks;
		}
	}

	onTrack(event) {
		const {
			detail: newTrack,
			target: { index },
		} = event;
		const updatedTracks = [...this.tracks];
		updatedTracks[index] = newTrack;
		this.tracks = updatedTracks;
	}
	onTrackAdd() {
		const newTrack = {
			instrument: "New Track",
			clip: { lengthInBeats: 4, notes: [] },
		};
		this.addTrack(newTrack);
	}
	onTrackDelete(event) {
		const {
			detail: { index },
		} = event;
		const updatedTracks = [...this.tracks];
		updatedTracks.splice(index, 1);
		this.tracks = updatedTracks;
	}

	onPlay(event) {
		this.togglePlayback();
	}

	onExport() {
		const projectJson = this.exportSequencerProject();
		const filename = "sequencer_project.json";
		const blob = new Blob([projectJson], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = filename;
		link.click();
	}

	onImport(event) {
		const file = event.target.files[0];
		const reader = new FileReader();

		reader.onload = (e) => {
			const contents = e.target.result;
			this.importSequencerProject(contents);
		};

		reader.readAsText(file);
	}

	onSubmit(event) {
		event.preventDefault();
	}

	onInput(event) {
		const { name, value } = event.target;
		if (name === "bpm") {
			this.bpm = value;
		}
	}

	render() {
		this.innerHTML = "";
		const menu = this.createMenu();
		const tracks = this.createTracks();
		this.append(menu, ...tracks);
	}

	createMenu() {
		const $menu = document.createElement("form");
		$menu.addEventListener("submit", this.onSubmit.bind(this));

		const $playBtn = document.createElement("button");
		$playBtn.innerText = this.isPlaying ? "Stop" : "Play";
		$playBtn.addEventListener("click", this.onPlay.bind(this));

		const $addTrackBtn = document.createElement("button"); // Add button element
		$addTrackBtn.innerText = "Add Track"; // Set button text
		$addTrackBtn.addEventListener("click", this.onTrackAdd.bind(this)); // Add click event listener

		const $exportBtn = document.createElement("button");
		$exportBtn.innerText = "Export";
		$exportBtn.addEventListener("click", this.onExport.bind(this));

		const $importLabel = document.createElement("label");
		$importLabel.innerText = "Import";
		const $importInput = document.createElement("input");
		$importInput.setAttribute("title", "Import project");
		$importInput.setAttribute("placeholder", "Import project");
		$importInput.setAttribute("type", "file");
		$importInput.setAttribute("accept", ".json");
		$importInput.addEventListener("change", this.onImport.bind(this));
		$importLabel.append($importInput);

		const $bpmInput = document.createElement("input");
		$bpmInput.setAttribute("name", "bpm");
		$bpmInput.setAttribute("type", "number");
		$bpmInput.setAttribute("step", BPM_STEP);
		$bpmInput.setAttribute("min", BPM_MIN);
		$bpmInput.setAttribute("max", BPM_MAX);
		$bpmInput.value = this.bpm;
		$bpmInput.addEventListener("change", this.onInput.bind(this));

		$menu.append($playBtn, $addTrackBtn, $exportBtn, $importLabel, $bpmInput);
		return $menu;
	}

	createTracks() {
		return this.tracks.map((track, index) => this.createTrack(track, index));
	}

	createTrack(track, index) {
		const $track = document.createElement("midi-track");
		$track.track = track;
		$track.setAttribute("index", index);
		$track.addEventListener("track", this.onTrack.bind(this));

		const $deleteButton = document.createElement("button");
		$deleteButton.innerText = "Delete Track";
		$deleteButton.addEventListener("click", this.onTrackDelete.bind(this));

		const $trackContainer = document.createElement("div");
		$trackContainer.classList.add("track-container");
		$trackContainer.append($track, $deleteButton);

		return $trackContainer;
	}
}

customElements.define("midi-sequencer", MidiSequencer);
