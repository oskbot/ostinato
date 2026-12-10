import test from "ava";
import fs from "node:fs";
import path from "node:path";
import { songProject, jamProject, BUILT_INS, refOf, projectOf, queryOf, makeRef } from "../src/lib/music/projects.js";
import { riff } from "../src/lib/music/riffs.js";
import { decode, encode, tidy } from "../src/lib/music/clip.js";

/* the old parsers and builders (sketch-pad-sources.js fromBuiltIn, jam-band.js sketchpadHref, projects.js BUILT_INS), pasted, against refOf / projectOf / queryOf */

const oldBuiltIn = (q) => {
	const num = (k) => Number(q.get(k)) || undefined;
	return q.get("song")
		? songProject(q.get("song"), { bars: q.get("bars"), bpm: num("bpm"), feel: q.get("feel") })
		: jamProject({ chords: q.get("jam").split(/[.\s]+/).filter(Boolean), feel: q.get("feel") || "rock", bpm: num("bpm") || 70, voiceLead: q.has("vl") });
};
const oldBuiltInQuery = (b) => new URLSearchParams(b.song ? { song: b.song } : { jam: b.chords.join("."), feel: b.feel, bpm: String(b.bpm), ...(b.voiceLead ? { vl: "1" } : {}) }).toString();
const oldHref = ({ riff: r, bars, chords, feel, voiceLead, bpm, muted }) => {
	const q = new URLSearchParams();
	if (r) {
		q.set("song", r.id);
		if (bars) q.set("bars", bars);
	} else {
		q.set("jam", chords.join("."));
		q.set("feel", feel || "rock");
		if (voiceLead) q.set("vl", "1");
	}
	if (bpm) q.set("bpm", bpm);
	q.set("mute", [...(muted || [])].join(" "));
	return q.toString();
};
const newHref = ({ riff: r, bars, chords, feel, voiceLead, bpm, muted }) => {
	const p = [];
	if (r) {
		if (bars) p.push(["bars", bars]);
	} else {
		p.push(["feel", feel || "rock"]);
		if (voiceLead) p.push(["vl", "1"]);
	}
	if (bpm) p.push(["bpm", bpm]);
	p.push(["mute", [...(muted || [])].join(" ")]);
	return queryOf(r ? makeRef("song", r.id, p) : makeRef("jam", chords.join("."), p));
};

test("every built-in: its query is queryOf its ref, and its project is the one the old parse built", (t) => {
	t.true(BUILT_INS.length >= 4);
	for (const b of BUILT_INS) {
		const old = oldBuiltInQuery(b);
		t.is(b.query, old);
		const ref = refOf(old);
		t.is(queryOf(ref), old);
		const { ref: _r, params: _p, ...now } = projectOf(ref);
		t.deepEqual(now, oldBuiltIn(new URLSearchParams(old)));
	}
});

test("a lesson's own queries (bars, bpm, feel, vl, mute, odd chords) round-trip character for character and open the same project", (t) => {
	for (const s of [
		"song=gypsy-woman&bars=1+3&bpm=90&mute=bass+piano",
		"song=gypsy-woman&feel=house",
		"jam=Dm7.G7.Cmaj7.Cmaj7&feel=swing&vl=1&bpm=90&mute=",
		"jam=C%23m7.F%2FA.Bb&feel=rock&mute=piano",
		"jam=Am.F.C.G&bpm=70",
		"jam=Xq",
		"song=nope",
	]) {
		const ref = refOf(s);
		t.is(queryOf(ref), s, s);
		const a = oldBuiltIn(new URLSearchParams(s));
		const b = projectOf(ref);
		t.deepEqual(b && (({ ref: _r, params: _p, ...x }) => x)(b), a, s);
	}
});

test("a take is take:<id>, the same ref from ?r= and from the id alone; a link is its hash", (t) => {
	t.is(refOf("r=abc123"), "take:abc123");
	t.is(queryOf(refOf("r=abc123")), "r=abc123");
	t.is(projectOf("take:abc123").id, projectOf(refOf("?r=abc123&other=1")).id);
	t.is(queryOf(makeRef("take", "a b")), "r=" + encodeURIComponent("a b"));
	t.is(refOf("", ""), null);
	t.is(refOf("", "#"), null);
	// r wins over song, song over the hash, as before
	t.is(refOf("r=x&song=gypsy-woman", "#1/90"), "take:x");
	t.true(refOf("song=gypsy-woman", "#1/90").startsWith("song:"));
	const clips = [tidy({ bpm: 90, bars: 1, notes: [{ step: 0, len: 2, midi: 60 }] })];
	const hash = "#" + encode(clips);
	const p = projectOf(refOf("", hash));
	t.is(p.kind, "link");
	t.deepEqual(p.clips, decode(hash));
	t.is(queryOf(refOf("", hash)), "");
});

test("the Sketchpad link of every <jam-band> in the lessons: the old query and the new are the same", (t) => {
	const files = [];
	const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".md") && files.push(path.join(d, e.name))));
	walk("src/content");
	let n = 0;
	for (const f of files)
		for (const m of fs.readFileSync(f, "utf8").matchAll(/<jam-band\b([^>]*)>/g)) {
			const a = Object.fromEntries([...m[1].matchAll(/([\w-]+)=(?:"([^"]*)"|'([^']*)')/g)].map((x) => [x[1], x[2] ?? x[3]]));
			const has = (k) => k in a || new RegExp(`\\s${k}(\\s|$)`).test(m[1]);
			let chords = [];
			try {
				chords = a.chords ? JSON.parse(a.chords) : ["Am", "F", "C", "G"];
			} catch {}
			const input = { riff: a.riff ? riff(a.riff) : null, bars: a.bars, chords, feel: a.feel, voiceLead: has("voice-lead"), bpm: a.bpm, muted: (a.mute || "").split(/\s+/).filter(Boolean) };
			if (a.riff && !input.riff) continue;
			t.is(newHref(input), oldHref(input), f);
			n++;
		}
	t.true(n >= 18, "found " + n);
});
