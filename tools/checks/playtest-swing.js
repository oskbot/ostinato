// Playtest issue 2: the swing ii-V-I passes with guide tones (3rd + 7th) and with whole chords, and says so.
// Run: node tools/check.mjs <origin>/ex/sevenths/003-swing-the-two-five-one tools/checks/playtest-swing.js
const out = {};
const band = document.querySelector("#content jam-band");
const chords = band._chords || band.chords || [];
const slot = (c, names) => ({ chord: c, heard: new Set(names) });
const pass = (pick) => {
	const cs = ["Dm7", "G7", "Cmaj7", "Cmaj7"].map((s) => band.parseChord?.(s));
	return cs;
};
// ask the band's own judge: heard = guide tones only, every bar
band.startPerf = performance.now() - 4 * (60000 / band.bpm) * band.beats - 100;
const cs = band._chords;
const run = (pick) => { band.slots = cs.map((c, i) => ({ chord: c, onset: 0, heard: new Set(pick(c)), firstMs: 0 })); band.feedback(); return band.result.passed; };
out.guideTonesPass = run((c) => [c.names[1], c.names[3]]);
out.fullChordsPass = run((c) => c.names);
out.rootOnlyFails = !run((c) => [c.names[0]]);
out.said = /third and seventh/.test(document.querySelector("#content").innerText);
return out;
