import test from "ava";
import fs from "node:fs";
import path from "node:path";
import { lights, whiteSpan, pc } from "../src/lib/ui/quest-match.js";
import { judge } from "../src/lib/ui/jam-judge.js";

// a phone held upright at 320px shows 7 white keys; the dock holds midi 12 (C1) to 107
const KEYS = 7;
const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const dock = Array.from({ length: 96 }, (_, i) => ({ midi: 12 + i, name: NAMES[(12 + i) % 12] }));
// as quest-list reads notes="…": "C4" is a key (labels run one high: C5 is 60), "C" any C
const token = (s) => {
	const m = /^([A-G][#b]?)(-?\d)$/i.exec(s);
	return m ? { kind: "midi", value: 12 * Number(m[2]) + pc(m[1]) } : { kind: "name", value: s.toUpperCase() };
};
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".md") ? [path.join(d, e.name)] : []));
const quests = walk("src/content/ex").flatMap((f) =>
	[...fs.readFileSync(f, "utf8").matchAll(/<quest-item([^>]*)>([^<]*)/g)].map(([, attrs, label]) => {
		const a = Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
		return { file: f, label, type: a.type, name: a.name?.toUpperCase(), tokens: a.notes?.split(/\s+/).map(token) };
	}),
);

// the dock frames lit keys wider than the screen from the lowest: a sequence may run wider
// as long as the key to play next is the lowest still lit
test("every lesson quest's next key is on a 7-key phone, step by step", (t) => {
	const wide = [];
	for (const q of quests.filter((q) => ["chord", "sequence", "pressNoteName"].includes(q.type))) {
		const steps = q.type === "sequence" ? q.tokens.length : 1;
		for (let i = 0; i < steps; i++) {
			const lit = lights(q, dock, i);
			if (!lit.length) wide.push(`${q.file}: ${q.label} lights nothing`);
			else if (whiteSpan(lit) > KEYS && !(q.type === "sequence" && lights(q, dock, i)[0] === Math.min(...lit))) wide.push(`${q.file}: ${q.label} from step ${i + 1} spans ${whiteSpan(lit)}`);
		}
	}
	t.deepEqual(wide, []);
});

test("a note name lights one key near middle C, not every octave", (t) => {
	t.deepEqual(lights({ type: "pressNoteName", name: "C" }, dock), [60]);
	t.deepEqual(lights({ type: "pressNoteName", name: "F" }, dock), [65]);
});

test("a sequence lights what's left to play; a name said again is the same key", (t) => {
	const walkUp = { type: "sequence", tokens: "C D E F G A B C".split(" ").map(token) };
	t.is(lights(walkUp, dock, 0).length, 8);
	t.deepEqual(lights(walkUp, dock, 7), [72]);
	t.deepEqual(lights({ type: "sequence", tokens: "A A E E".split(" ").map(token) }, dock), [57, 64]);
	t.deepEqual(lights({ type: "sequence", tokens: ["C4", "C5"].map(token) }, dock, 1), [60]);
});

const bar = (heard, firstMs = 20) => ({ label: "Am", size: 3, heard, firstMs: heard ? firstMs : null });
const keys = (r) => r.lines.map((l) => l[0]);

test("jam feedback speaks of the bars played so far", (t) => {
	// one full bar of seven: no "most chords landed", no "right on the beat"
	const one = judge([bar(3), ...Array(6).fill(bar(0))], { loop: 4 });
	t.deepEqual(keys(one), ["band_some"]);
	t.deepEqual(one.lines[0][1], { full: 1, bars: 7, chord: "Am" });
	t.false(one.result.passed);
	t.deepEqual(keys(judge([bar(3), bar(3), bar(3), bar(1)], { loop: 4 })), ["band_slipping", "band_steady"]);
	t.deepEqual(keys(judge([bar(1), bar(2)], { loop: 4 })), ["band_forming"]);
	t.deepEqual(keys(judge([bar(0), bar(0)])), ["band_alone"]);
	const all = judge([bar(3), bar(3), bar(3), bar(3)], { loop: 4 });
	t.deepEqual(keys(all), ["band_every_chord", "band_steady"]);
	t.true(all.result.passed);
	t.false(judge([bar(3), bar(3)], { loop: 4 }).result.passed);
});
