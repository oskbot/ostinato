import { CHROMATIC_SCALE_NOTES } from "./config.js";
import { GM_PROGRAMS, GM_DRUMS, DRUM_CHANNEL } from "./synths/gm-names.js";

/*
	 General Midi (GM MIDI)
	 https://en.wikipedia.org/wiki/General_MIDI
 */

/* 0x0F (binary: 00001111) and 0xF0 (binary: 11110000) */
const MIDI_COMMAND_MASK = 0xf0; // Mask to extract the MIDI command type
const MIDI_CHANNEL_MASK = 0xf; // Mask to extract the MIDI channel
const TOP_MIDI_NOTE = 127;

const MIDI_MESSAGES = {
	noteOn: 0x90,
	noteOff: 0x80,
	polyAftertouch: 0xa0,
	controlChange: 0xb0,
	programChange: 0xc0,
	channelAftertouch: 0xd0,
	pitchBend: 0xe0,
	systemExclusiveStart: 0xf0,
	timeCodeQuarterFrame: 0xf1,
	songPositionPointer: 0xf2,
	songSelect: 0xf3,
	tuneRequest: 0xf6,
	systemExclusiveEnd: 0xf7,
	timingClock: 0xf8,
	start: 0xfa,
	continue: 0xfb,
	stop: 0xfc,
	activeSensing: 0xfe,
	systemReset: 0xff,
};

const MIDI_CONTROL_CHANGES = {
	modulation: 1,
	volume: 7,
	channelPan: 10,
	expressionController: 11,
	ribbonController: 16,
	sustain: 64,
	sustainLevel: 79,
	decayGeneric: 80,
	sostenuto: 66,
	softPedal: 67,
	lsb: 100,
	msb: 101,
	allSoundOff: 120,
	resetAllControllers: 121,
	allNotes: 123,
};

/* GM program and drum names, from synths/gm-names.js (the full GM 1 tables).
   Keyed by slug as before; each also knows its number. */
const MIDI_INSTRUMENTS_MAP = new Map(
	GM_PROGRAMS.map((p) => [p.id, { category: p.family, name: p.name, program: p.program }]),
);
const MIDI_PERCUSSIONS_MAP = new Map(
	GM_DRUMS.map((d) => [d.id, { category: "percussions", name: d.name, key: d.key }]),
);

/* channel 9 (10 to people) is drums: there a number is a key, not a program */
function getMidiProgram(program, channel) {
	return (channel === DRUM_CHANNEL ? getPercussionFromProgram(program) : getInstrumentFromProgram(program)) || null;
}
function getInstrumentFromProgram(program) {
	const p = GM_PROGRAMS[program];
	return p && MIDI_INSTRUMENTS_MAP.get(p.id);
}
function getPercussionFromProgram(key) {
	const d = GM_DRUMS.find((x) => x.key === key);
	return d && MIDI_PERCUSSIONS_MAP.get(d.id);
}

/* from a `midimessage` event data, get its meaning */
function getMidimessageInfo(midimessageData) {
	const MIDI_COMMAND_MASK = 0xf0; // Mask to extract the MIDI command type
	const MIDI_CHANNEL_MASK = 0xf; // Mask to extract the MIDI channel
	const midiInfo = {
		// Extract the command by shifting 4 bits to the right
		// command is in the higher 4 bits, channel in the lower 4 bits.
		command: midimessageData[0] >> 4,
		// Extract the channel by applying the channel mask
		channel: midimessageData[0] & MIDI_CHANNEL_MASK,
		// Extract the command type by applying the command mask
		type: midimessageData[0] & MIDI_COMMAND_MASK,
		// First data byte, its meaning depends on the message type
		dataByte1: midimessageData[1],
		// Second data byte, is always the velocity, and meaning varies
		velocity: midimessageData[2],
	};
	return midiInfo;
}

const generateChromaticMidiNotes = (scaleNotes = CHROMATIC_SCALE_NOTES) => {
	const octaves = 11;
	const rootMidiCode = 0; // C-1
	const offset = scaleNotes.length;
	const chromaticMidiNotes = {};
	scaleNotes.forEach((note, noteChromaticIndex) => {
		const midiNotes = generateMidiForNote({
			length: octaves,
			rootMidiCode,
			scaleOffset: offset,
			noteOffset: noteChromaticIndex,
		});
		chromaticMidiNotes[note.name] = midiNotes;
	});
	return chromaticMidiNotes;
};

const generateMidiForNote = ({
	length,
	rootMidiCode,
	scaleOffset,
	noteOffset,
}) => {
	const allNotes = Array(length)
		.fill(0)
		.map((_, index) => {
			return rootMidiCode + scaleOffset * index + noteOffset;
		});
	return allNotes.filter((note) => note <= TOP_MIDI_NOTE);
};

const generateMidiNotesMap = (allMidiByNotes) => {
	const midiNotesMap = {};
	Object.keys(allMidiByNotes).forEach((noteName, nodeChromaticIndex) => {
		const noteMidiCodes = allMidiByNotes[noteName];
		noteMidiCodes.forEach((noteMidiCode, noteOctaveIndex) => {
			midiNotesMap[noteMidiCode] = {
				octave: noteOctaveIndex,
				midi: noteMidiCode,
				name: noteName,
			};
		});
	});
	return midiNotesMap;
};

const MIDI_NOTES = generateChromaticMidiNotes(CHROMATIC_SCALE_NOTES);
const MIDI_NOTES_MAP = generateMidiNotesMap(MIDI_NOTES);

export {
	MIDI_INSTRUMENTS_MAP,
	MIDI_PERCUSSIONS_MAP,
	getMidiProgram,
	getInstrumentFromProgram,
	getPercussionFromProgram,
	getMidimessageInfo,
	MIDI_MESSAGES,
	MIDI_CONTROL_CHANGES,
	MIDI_NOTES,
	MIDI_NOTES_MAP,
	generateMidiNotesMap,
	generateChromaticMidiNotes as generateMidiNotes,
};
