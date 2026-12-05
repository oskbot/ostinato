import test from "ava";
import {
	CHROMATIC_SCALE_NOTES,
	createNoteTable,
} from "../../src/lib/piano/config.js";

import { generateMidiNotes } from "../../src/lib/piano/midi-gm.js";

test.before((t) => {
	t.context.midiNotes = generateMidiNotes();
});

/* (should be) this output object for "generateMidiNotes" */
const chromaticMidiNotes = {
	C: [0, 12, 24, 36, 48, 60, 72, 84, 96, 108, 120],
	"C#": [1, 13, 25, 37, 49, 61, 73, 85, 97, 109, 121],
	D: [2, 14, 26, 38, 50, 62, 74, 86, 98, 110, 122],
	"D#": [3, 15, 27, 39, 51, 63, 75, 87, 99, 111, 123],
	E: [4, 16, 28, 40, 52, 64, 76, 88, 100, 112, 124],
	F: [5, 17, 29, 41, 53, 65, 77, 89, 101, 113, 125],
	"F#": [6, 18, 30, 42, 54, 66, 78, 90, 102, 114, 126],
	G: [7, 19, 31, 43, 55, 67, 79, 91, 103, 115, 127],
	"G#": [8, 20, 32, 44, 56, 68, 80, 92, 104, 116],
	A: [9, 21, 33, 45, 57, 69, 81, 93, 105, 117],
	"A#": [10, 22, 34, 46, 58, 70, 82, 94, 106, 118],
	B: [11, 23, 35, 47, 59, 71, 83, 95, 107, 119],
};

/* source: https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Simple_synth */
const moz_createNoteTable = () => {
	let noteFreq = [];
	for (let i = 0; i < 9; i++) {
		noteFreq[i] = [];
	}
	noteFreq[0]["A"] = 27.5;
	noteFreq[0]["A#"] = 29.135235094880619;
	noteFreq[0]["B"] = 30.867706328507756;
	noteFreq[1]["C"] = 32.703195662574829;
	noteFreq[1]["C#"] = 34.647828872109012;
	noteFreq[1]["D"] = 36.708095989675945;
	noteFreq[1]["D#"] = 38.890872965260113;
	noteFreq[1]["E"] = 41.203444614108741;
	noteFreq[1]["F"] = 43.653528929125485;
	noteFreq[1]["F#"] = 46.249302838954299;
	noteFreq[1]["G"] = 48.999429497718661;
	noteFreq[1]["G#"] = 51.913087197493142;
	noteFreq[1]["A"] = 55.0;
	noteFreq[1]["A#"] = 58.270470189761239;
	noteFreq[1]["B"] = 61.735412657015513;
	noteFreq[2]["C"] = 65.406391325149658;
	noteFreq[2]["C#"] = 69.295657744218024;
	noteFreq[2]["D"] = 73.41619197935189;
	noteFreq[2]["D#"] = 77.781745930520227;
	noteFreq[2]["E"] = 82.406889228217482;
	noteFreq[2]["F"] = 87.307057858250971;
	noteFreq[2]["F#"] = 92.498605677908599;
	noteFreq[2]["G"] = 97.998858995437323;
	noteFreq[2]["G#"] = 103.826174394986284;
	noteFreq[2]["A"] = 110.0;
	noteFreq[2]["A#"] = 116.540940379522479;
	noteFreq[2]["B"] = 123.470825314031027;
	noteFreq[3]["C"] = 130.812782650299317;
	noteFreq[3]["C#"] = 138.591315488436048;
	noteFreq[3]["D"] = 146.83238395870378;
	noteFreq[3]["D#"] = 155.563491861040455;
	noteFreq[3]["E"] = 164.813778456434964;
	noteFreq[3]["F"] = 174.614115716501942;
	noteFreq[3]["F#"] = 184.997211355817199;
	noteFreq[3]["G"] = 195.997717990874647;
	noteFreq[3]["G#"] = 207.652348789972569;
	noteFreq[3]["A"] = 220.0;
	noteFreq[3]["A#"] = 233.081880759044958;
	noteFreq[3]["B"] = 246.941650628062055;
	noteFreq[4]["C"] = 261.625565300598634;
	noteFreq[4]["C#"] = 277.182630976872096;
	noteFreq[4]["D"] = 293.66476791740756;
	noteFreq[4]["D#"] = 311.12698372208091;
	noteFreq[4]["E"] = 329.627556912869929;
	noteFreq[4]["F"] = 349.228231433003884;
	noteFreq[4]["F#"] = 369.994422711634398;
	noteFreq[4]["G"] = 391.995435981749294;
	noteFreq[4]["G#"] = 415.304697579945138;
	noteFreq[4]["A"] = 440.0;
	noteFreq[4]["A#"] = 466.163761518089916;
	noteFreq[4]["B"] = 493.883301256124111;
	noteFreq[5]["C"] = 523.251130601197269;
	noteFreq[5]["C#"] = 554.365261953744192;
	noteFreq[5]["D"] = 587.32953583481512;
	noteFreq[5]["D#"] = 622.253967444161821;
	noteFreq[5]["E"] = 659.255113825739859;
	noteFreq[5]["F"] = 698.456462866007768;
	noteFreq[5]["F#"] = 739.988845423268797;
	noteFreq[5]["G"] = 783.990871963498588;
	noteFreq[5]["G#"] = 830.609395159890277;
	noteFreq[5]["A"] = 880.0;
	noteFreq[5]["A#"] = 932.327523036179832;
	noteFreq[5]["B"] = 987.766602512248223;
	noteFreq[6]["C"] = 1046.502261202394538;
	noteFreq[6]["C#"] = 1108.730523907488384;
	noteFreq[6]["D"] = 1174.659071669630241;
	noteFreq[6]["D#"] = 1244.507934888323642;
	noteFreq[6]["E"] = 1318.510227651479718;
	noteFreq[6]["F"] = 1396.912925732015537;
	noteFreq[6]["F#"] = 1479.977690846537595;
	noteFreq[6]["G"] = 1567.981743926997176;
	noteFreq[6]["G#"] = 1661.218790319780554;
	noteFreq[6]["A"] = 1760.0;
	noteFreq[6]["A#"] = 1864.655046072359665;
	noteFreq[6]["B"] = 1975.533205024496447;
	noteFreq[7]["C"] = 2093.004522404789077;
	noteFreq[7]["C#"] = 2217.461047814976769;
	noteFreq[7]["D"] = 2349.318143339260482;
	noteFreq[7]["D#"] = 2489.015869776647285;
	noteFreq[7]["E"] = 2637.020455302959437;
	noteFreq[7]["F"] = 2793.825851464031075;
	noteFreq[7]["F#"] = 2959.955381693075191;
	noteFreq[7]["G"] = 3135.963487853994352;
	noteFreq[7]["G#"] = 3322.437580639561108;
	noteFreq[7]["A"] = 3520.0;
	noteFreq[7]["A#"] = 3729.310092144719331;
	noteFreq[7]["B"] = 3951.066410048992894;
	noteFreq[8]["C"] = 4186.009044809578154;
	return noteFreq;
};

test("generates midi notes for each chromatic scale note", (t) => {
	Object.entries(t.context.midiNotes).map(([name, midiValues], index) => {
		const expectedEntry = chromaticMidiNotes[name];
		midiValues.forEach((midiValue, index) => {
			t.is(midiValue, expectedEntry[index]);
		});
	});
});

test("there are notes from 0 to 127 (so 127)", (t) => {
	const topMidiNote = 127;
	let allMidiNotes = [];
	Object.entries(t.context.midiNotes).map(([name, midiValues], index) => {
		midiValues.forEach((midiValue, index) => {
			allMidiNotes.push(midiValue);
		});
	});
	allMidiNotes = allMidiNotes.sort((a, b) => a - b);
	/* there are 128 notes from zero, 128 midi bits */
	t.is(allMidiNotes.length, topMidiNote + 1);
	t.is(allMidiNotes[0], 0);
	allMidiNotes.forEach((note, index) => {
		t.is(note, index);
	});
});

test("noteTable has a frequency for each note", (t) => {
	const mozNoteTable = moz_createNoteTable();
	const noteTable = createNoteTable();
	/* test all available notes in the mozilla table */
	for (let i = 0; i < mozNoteTable.length - 1; i++) {
		CHROMATIC_SCALE_NOTES.forEach((chromaticNote) => {
			const mozValue = mozNoteTable[i][chromaticNote.name];
			const generatedValue = noteTable[i][chromaticNote.name];
			const roundTo = 11; // digits after the comma
			const round = (float) => {
				return Number.parseFloat(float).toFixed(roundTo);
			};
			if (mozValue) {
				t.is(round(mozValue, roundTo), round(generatedValue, roundTo));
			}
		});
	}
});
