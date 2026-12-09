import test from "ava";
import { INTERVALS, intervalNotes } from "../src/lib/music/intervals.js";
import { ROOTS } from "../src/lib/music/scales.js";

const LETTERS = "CDEFGAB";
// a 2nd is 1 letter up, a 3rd 2, … octave 0 (same letter, next octave); the tritone (half way
// between a 4th and a 5th) has no single right answer, so either 3 or 4 letters up is fine
const degree = (name) => (name === "Octave" ? 8 : name === "Tritone" ? null : Number(name.match(/\d+/)[0]));

test("every interval, from every root, is spelled the letter its number says (tritone either way)", (t) => {
	for (const iv of INTERVALS) {
		for (const root of ROOTS) {
			const { names } = intervalNotes(iv, root);
			const top = names[1];
			t.regex(top, /^[A-G](##?|b{1,2})?$/, `${iv.name} from ${root}: ${top}`);
			const steps = (LETTERS.indexOf(top[0]) - LETTERS.indexOf(root[0]) + 7) % 7;
			const d = degree(iv.name);
			const wanted = d === null ? [3, 4] : [(d - 1) % 7];
			t.true(wanted.includes(steps), `${iv.name} from ${root}: ${top} is ${steps} letters up, wanted ${wanted}`);
		}
	}
});

test("named examples", (t) => {
	const third = INTERVALS.find((i) => i.id === "major-3rd");
	t.is(intervalNotes(third, "B").names[1], "D#");
	t.is(intervalNotes(third, "Db").names[1], "F");
	t.is(intervalNotes(third, "F#").names[1], "A#");
});
