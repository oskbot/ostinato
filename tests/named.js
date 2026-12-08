import test from "ava";
import { named, chordSymbol, chordName } from "../src/lib/i18n/index.js";

test("a chord symbol in each language's note names", (t) => {
	t.is(named("Dbmaj7", "letters"), "D♭maj7");
	t.is(named("Dbmaj7", "german"), "Desmaj7");
	t.is(named("Dbmaj7", "solfege"), "ré♭ maj7");
	t.is(named("Bb7", "german"), "B7");
	t.is(named("Bm", "german"), "Hm");
	t.is(named("F#m7b5", "letters"), "F♯m7♭5");
	t.is(named("Am", "solfege"), "la m");
});
test("a note alone, and on the server letters", (t) => {
	t.is(named("Bb", "solfege"), "si♭");
	t.is(named("C#", "german"), "Cis");
	t.is(named("E"), "E");
	t.is(named("Fx", "german"), "Fx");
	t.is(named("C##", "letters"), "C𝄪");
});
test("the same root as chordSymbol and chordName use", (t) => {
	t.is(named("Eb", "german"), chordSymbol("Eb", "german"));
	t.true(chordName("Am", "fr", "solfege").startsWith(named("A", "solfege")));
});
