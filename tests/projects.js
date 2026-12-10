import test from "ava";
import { songProject, jamProject } from "../src/lib/music/projects.js";
import { riff, barOf } from "../src/lib/music/riffs.js";
import { parseChord } from "../src/lib/music/chords.js";
import { FEELS, BASS, PIANO, DRUMS, find, bassNotes, pianoNotes, hitsAt } from "../src/lib/music/patterns.js";

test("a song is the riff's looped bars, organ and bass as the band plays them, and the feel's drums", (t) => {
	const p = songProject("gypsy-woman", { bars: "1 3" });
	const r = riff("gypsy-woman");
	t.is(p.clips.length, 3);
	t.deepEqual(p.chords, [r.chords[0], r.chords[2]]);
	t.is(p.clips[0].program, r.clips.piano.program);
	t.is(p.clips[1].program, r.clips.bass.program);
	t.true(p.clips[2].drums);
	// bar 2 of the project is the riff's bar 3, note for note
	const bar = (c, i) => c.notes.filter((n) => n.step >= i * 16 && n.step < (i + 1) * 16).map((n) => [n.step - i * 16, n.midi, n.len]);
	t.deepEqual(bar(p.clips[0], 1), barOf(r.clips.piano, 2).map((n) => [n.step, n.midi, n.len]));
	t.deepEqual(bar(p.clips[1], 1), barOf(r.clips.bass, 2).map((n) => [n.step, n.midi, n.len]));
	// the drums are the house feel's, every step the band would hit
	const rows = find(DRUMS, FEELS.house.drums).rows;
	for (let s = 0; s < 16; s++) t.deepEqual(bar(p.clips[2], 0).filter((n) => n[0] === s).map((n) => n[1]).sort(), hitsAt(rows, s).map((h) => h.key).sort());
});

test("a jam is the feel's patterns on each chord, a bar each, as the band plays them", (t) => {
	const p = jamProject({ chords: ["Am", "F", "C", "G"], feel: "rock", bpm: 70 });
	t.is(p.clips[0].bars, 4);
	t.deepEqual(p.chords, [["Am"], ["F"], ["C"], ["G"]]);
	const cs = ["Am", "F", "C", "G"].map(parseChord);
	const want = cs.flatMap((c, i) => bassNotes(find(BASS, FEELS.rock.bass), c, cs[(i + 1) % 4]).map((n) => [n.step + i * 16, n.midi]));
	t.deepEqual(p.clips[1].notes.map((n) => [n.step, n.midi]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), want.sort((a, b) => a[0] - b[0] || a[1] - b[1]));
	const wantP = cs.flatMap((c, i) => pianoNotes(find(PIANO, FEELS.rock.piano), c, cs[(i + 1) % 4]).map((n) => [n.step + i * 16, n.midi]));
	t.deepEqual(p.clips[0].notes.map((n) => [n.step, n.midi]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), wantP.sort((a, b) => a[0] - b[0] || a[1] - b[1]));
	t.is(p.clips[1].program, FEELS.rock.programs.bass);
	t.is(jamProject({ chords: ["Xq"] }), null);
});

test("every chord loop a lesson plays is a built-in jam, and every riff a built-in song", async (t) => {
	const { BUILT_INS } = await import("../src/lib/music/projects.js");
	const { RIFFS } = await import("../src/lib/music/riffs.js");
	const fs = await import("node:fs");
	const path = await import("node:path");
	const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".md") ? [path.join(d, e.name)] : []));
	const jams = new Set(walk("src/content/ex").flatMap((f) => [...fs.readFileSync(f, "utf8").matchAll(/<jam-band chords='([^']+)'/g)].map((m) => JSON.parse(m[1]).join(" "))));
	const have = new Set(BUILT_INS.filter((b) => b.kind === "jam").map((b) => b.chords.join(" ")));
	for (const j of jams) t.true(have.has(j), j);
	for (const id of Object.keys(RIFFS)) t.true(BUILT_INS.some((b) => b.song === id), id);
});

test("a song's organ and bass are as loud as the band plays them (RIFF_LEVEL)", async (t) => {
	const { RIFF_LEVEL } = await import("../src/lib/music/projects.js");
	const p = songProject("gypsy-woman", { bars: "1" });
	const r = riff("gypsy-woman");
	const want = (c, level) => barOf(c, 0).map((n) => Math.round(((n.vel ?? 100) / 100) * level * 127));
	t.deepEqual(p.clips[0].notes.map((n) => n.vel ?? 100), want(r.clips.piano, RIFF_LEVEL.piano));
	t.deepEqual(p.clips[1].notes.map((n) => n.vel ?? 100), want(r.clips.bass, RIFF_LEVEL.bass));
});
