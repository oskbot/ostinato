import test from "ava";
import { generateMidiNotes } from "../../assets/js/config.js";

test.before((t) => {
	t.context.midiNotes = generateMidiNotes();
});

/* (should be) this output object for "generateMidiNotes" */
const chromaticMidiNotes = {
	C: [0, 12, 24, 36, 48, 60, 72, 84, 96, 108, 120, 132, 144],
	"C#": [1, 13, 25, 37, 49, 61, 73, 85, 97, 109, 121, 133, 145],
	D: [2, 14, 26, 38, 50, 62, 74, 86, 98, 110, 122, 134, 146],
	"D#": [3, 15, 27, 39, 51, 63, 75, 87, 99, 111, 123, 135, 147],
	E: [4, 16, 28, 40, 52, 64, 76, 88, 100, 112, 124, 136, 148],
	F: [5, 17, 29, 41, 53, 65, 77, 89, 101, 113, 125, 137, 149],
	"F#": [6, 18, 30, 42, 54, 66, 78, 90, 102, 114, 126, 138, 150],
	G: [7, 19, 31, 43, 55, 67, 79, 91, 103, 115, 127, 139, 151],
	"G#": [8, 20, 32, 44, 56, 68, 80, 92, 104, 116, 128, 140, 152],
	A: [9, 21, 33, 45, 57, 69, 81, 93, 105, 117, 129, 141, 153],
	"A#": [10, 22, 34, 46, 58, 70, 82, 94, 106, 118, 130, 142, 154],
	B: [11, 23, 35, 47, 59, 71, 83, 95, 107, 119, 131, 143, 155],
};

test("generates midi notes for each chromatic scale note", (t) => {
	Object.entries(t.context.midiNotes).map(([name, midiValues], index) => {
		const expectedEntry = chromaticMidiNotes[name];
		midiValues.forEach((midiValue, index) => {
			t.is(midiValue, expectedEntry[index]);
		});
	});
});

test("there are notes from 0 to 155 (so 156)", (t) => {
	const topMidiNote = 155;
	let allMidiNotes = [];
	Object.entries(t.context.midiNotes).map(([name, midiValues], index) => {
		midiValues.forEach((midiValue, index) => {
			allMidiNotes.push(midiValue);
		});
	});
	allMidiNotes = allMidiNotes.sort((a, b) => a - b);

	t.is(allMidiNotes.length, topMidiNote + 1);
	t.is(allMidiNotes[0], 0);
	t.is(allMidiNotes[allMidiNotes.length - 1], topMidiNote);

	allMidiNotes.forEach((note, index) => {
		t.is(note, index);
	});
});
