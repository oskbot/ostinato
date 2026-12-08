import test from "ava";
import { FOURTHS, nextFourth, fourthsFrom, upAndDown, practiceQuest } from "../src/lib/music/practice.js";

test("circle of fourths rotates cleanly through all 12 keys", (t) => {
	t.is(FOURTHS.length, 12);
	t.is(nextFourth("C"), "F");
	t.is(nextFourth("F"), "Bb");
	t.is(nextFourth("G"), "C");
	t.is(nextFourth("C#"), "F#");
	const fromG = fourthsFrom("G");
	t.is(fromG.length, 12);
	t.is(fromG[0], "G");
	t.is(fromG[1], "C");
	t.is(fromG[11], "D");
});

test("upAndDown appends descent without repeating top note", (t) => {
	t.deepEqual(upAndDown(["C", "D", "E"]), ["C", "D", "E", "D", "C"]);
	t.deepEqual(upAndDown(["C", "Eb"]), ["C", "Eb", "C"]);
});

test("practiceQuest builds scale, chord and interval quests", (t) => {
	const sc = practiceQuest({ kind: "scale", id: "double-harmonic", root: "C", upDown: false });
	t.is(sc.type, "sequence");
	t.deepEqual(sc.display, ["C", "Db", "E", "F", "G", "Ab", "B", "C"]);
	const scUD = practiceQuest({ kind: "scale", id: "double-harmonic", root: "C", upDown: true });
	t.is(scUD.notes.length, 15);
	t.is(scUD.notes[7], "C");
	t.is(scUD.notes[14], "C");

	const ch = practiceQuest({ kind: "chord", id: "minor", root: "Db" });
	t.is(ch.type, "chord");
	t.is(ch.symbol, "C#m");
	t.deepEqual(ch.notes, ["C#", "E", "G#"]);

	const iv = practiceQuest({ kind: "interval", id: "minor-3rd", root: "Bb", upDown: false });
	t.is(iv.type, "sequence");
	t.deepEqual(iv.notes, ["A#", "C#"]);
	t.deepEqual(iv.display, ["Bb", "Db"]);
	const ivUD = practiceQuest({ kind: "interval", id: "minor-3rd", root: "Bb", upDown: true });
	t.deepEqual(ivUD.notes, ["A#", "C#", "A#"]);
});
