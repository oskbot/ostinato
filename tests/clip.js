import test from "ava";
import { encode, decode, quantise, tidy, fits, beatOf, MAX_BARS, VEL } from "../src/lib/music/clip.js";

const chords = [[0, [57, 60, 64]], [16, [53, 57, 60]], [32, [48, 52, 55]], [48, [55, 59, 62]]];
const loop = { bpm: 90, beats: 4, steps: 16, bars: 4, program: 0, notes: chords.flatMap(([step, ms]) => ms.map((midi) => ({ midi, step, len: 16 }))) };
const LINK = "1/90/4.4/4/p0/0-16-57.60.64/16-16-53.57.60/32-16-48.52.55/48-16-55.59.62";
const one = (h) => decode(h)?.[0];

test("a four-chord loop is one short word per chord", (t) => {
	t.is(encode(loop), LINK);
	t.true(encode(loop).length < 80);
	t.true(fits(loop));
});

test("round trip: as written, through encodeURIComponent, and with a chat app's trailing punctuation", (t) => {
	t.deepEqual(one(LINK), tidy(loop));
	t.deepEqual(one("#" + LINK), tidy(loop));
	t.deepEqual(one(encodeURIComponent("#" + LINK)), tidy(loop));
	for (const tail of [".", ")", ").", "/", "%29", "%2E"]) t.deepEqual(one(LINK + tail), tidy(loop), tail);
	t.regex(encode(loop), /^[0-9a-z./-]+$/);
});

test("a melody keeps its lengths, its rests, its bars and its instrument", (t) => {
	const c = { bpm: 120, bars: 2, program: 24, notes: [{ midi: 60, step: 0, len: 3 }, { midi: 62, step: 4, len: 1 }, { midi: 64, step: 5, len: 2 }] };
	t.deepEqual(one(encode(c)), tidy(c));
	t.like(one(encode(c)), { bars: 2, program: 24 });
});

test("1. metre: beats and steps per beat; 3/4 and 4/4 in triplets are different links", (t) => {
	const waltz = { beats: 3, steps: 12, bars: 1, notes: [{ midi: 48, step: 0, len: 4 }, { midi: 55, step: 4, len: 4 }, { midi: 55, step: 8, len: 4 }] };
	const triplets = { beats: 4, steps: 12, bars: 1, notes: waltz.notes };
	t.is(encode(waltz).split("/")[2], "3.4");
	t.is(encode(triplets).split("/")[2], "4.3");
	t.like(one(encode(waltz)), { beats: 3, steps: 12 });
	t.like(one(encode(triplets)), { beats: 4, steps: 12 });
	t.deepEqual(one(encode(waltz)).notes, waltz.notes);
});

test("2. velocity: kept per note, left out of the link at the keys' own velocity", (t) => {
	const c = { bars: 1, notes: [{ midi: 60, step: 0, len: 4, vel: 40 }, { midi: 64, step: 0, len: 4 }, { midi: 67, step: 0, len: 4, vel: 127 }] };
	t.is(encode(c), "1/90/4.4/1/p0/0-4-60v40.64.67v127");
	t.deepEqual(one(encode(c)).notes, [{ midi: 60, step: 0, len: 4, vel: 40 }, { midi: 64, step: 0, len: 4 }, { midi: 67, step: 0, len: 4, vel: 127 }]);
	t.is(tidy({ notes: [{ midi: 60, step: 0, len: 1, vel: VEL }] }).notes[0].vel, undefined);
	t.is(tidy({ notes: [{ midi: 60, step: 0, len: 1, vel: 400 }] }).notes[0].vel, 127);
	const q = quantise([{ midi: 60, on: 0, off: 400, vel: 30 }], { bpm: 120 });
	t.is(q[0].vel, 30);
});

test("3. several clips, each with its own bars, and a one-clip link reads the same either way", (t) => {
	const drums = { drums: true, bars: 1, notes: [{ midi: 36, step: 0, len: 1 }, { midi: 38, step: 4, len: 1, vel: 70 }, { midi: 36, step: 8, len: 1 }, { midi: 38, step: 12, len: 1 }] };
	const link = encode([loop, drums]);
	t.is(link, LINK + "/d/b1/0-1-36/4-1-38v70/8-1-36/12-1-38");
	const [a, b] = decode(link);
	t.deepEqual(a, tidy(loop));
	t.like(b, { drums: true, bpm: 90, bars: 1 });
	t.deepEqual(b.notes, drums.notes);
	t.deepEqual(decode(link)[0], one(LINK));
	// written again, nothing is lost
	t.is(encode(decode(link)), link);
});

test("4. instrument: drums, a GM program, or one of our synths by name", (t) => {
	t.true(one(encode({ drums: true, notes: [{ midi: 36, step: 0, len: 1 }] })).drums);
	const ep = { program: 4, sound: "fm-epiano", notes: [{ midi: 60, step: 0, len: 4 }] };
	t.is(encode(ep), "1/90/4.4/1/p4/nfm-epiano/0-4-60");
	t.like(one(encode(ep)), { program: 4, sound: "fm-epiano" });
});

test("5. swing: in the header, and where it moves the off-beat", (t) => {
	const c = { swing: 2 / 3, notes: [{ midi: 60, step: 0, len: 2 }, { midi: 62, step: 2, len: 2 }] };
	t.is(encode(c), "1/90/4.4/1/s67/p0/0-2-60/2-2-62");
	t.is(one(encode(c)).swing, 0.67);
	t.is(one(LINK).swing, 0.5);
	t.is(beatOf(2, { swing: 0.67 }), 0.67);
	t.is(beatOf(1, { swing: 0.67 }), 0.25);
	t.is(beatOf(6, { swing: 0.5 }), 1.5);
});

test("options this version doesn't know are skipped and kept, in their place", (t) => {
	const future = "1/90/4.4/2/s60/k3/zfoo.1/p0/b1/m7/0-4-60/d/x2-y/0-1-36";
	const clips = decode(future);
	t.deepEqual(clips.extra, ["k3", "zfoo.1"]);
	t.deepEqual(clips[0].extra, ["m7"]);
	t.deepEqual(clips[1].extra, ["x2-y"]);
	t.is(encode(clips), future);
	// a changed note keeps the rest as it was
	const edited = [{ ...clips[0], notes: [{ midi: 62, step: 0, len: 4 }] }, clips[1]];
	t.is(encode(edited, { extra: clips.extra, bars: clips.bars }), "1/90/4.4/2/s60/k3/zfoo.1/p0/b1/m7/0-4-62/d/x2-y/0-1-36");
});

test("what isn't clips, or is another version, reads as null", (t) => {
	for (const h of ["", "#", "#hello", "#2/90/4.4/1/p0/0-4-60", "#1/90/4.4", "#1/90/16/1/p0/0-4-60", "#1/90/4.4/1/0-4-60", "#1/90/4.4/1/p0/0-4-x", "#1/90/4.4/1/p0/0+4:60"]) t.is(decode(h), null, h);
});

test("too many bars are cut; a long busy clip doesn't fit a link", (t) => {
	t.is(tidy({ bars: 20 }).bars, MAX_BARS);
	const busy = { bars: 8, notes: Array.from({ length: 512 }, (_, i) => ({ midi: 40 + (i % 4) * 12 + (i % 7), step: i >> 2, len: 1 + (i % 4) })) };
	t.false(fits(busy));
});

test("quantising: nearest step, grace notes keep a step of their own", (t) => {
	// 120 bpm: a sixteenth is 125 ms
	const q = quantise(
		[
			{ midi: 60, on: 10, off: 490 }, // a beat
			{ midi: 62, on: 470, off: 520 }, // a grace note, just before the next beat
			{ midi: 64, on: 505, off: 980 },
			{ midi: 48, on: -300, off: -100 }, // let go before the downbeat
			{ midi: 50, on: -40, off: 240 }, // held into it
		],
		{ bpm: 120 },
	);
	t.deepEqual(
		q.sort((a, b) => a.step - b.step || a.midi - b.midi),
		[
			{ midi: 50, step: 0, len: 2 },
			{ midi: 60, step: 0, len: 4 },
			{ midi: 62, step: 3, len: 1 },
			{ midi: 64, step: 4, len: 4 },
		],
	);
});

test("quantising: a key played again cuts the one before it", (t) => {
	const q = quantise([{ midi: 60, on: 0, off: 600 }, { midi: 60, on: 250, off: 500 }], { bpm: 120 });
	t.deepEqual(q, [{ midi: 60, step: 0, len: 2 }, { midi: 60, step: 2, len: 2 }]);
});

test("a muted clip keeps its m in the link, and an old reader just keeps it", async (t) => {
	const { encode, decode } = await import("../src/lib/music/clip.js");
	const text = encode([{ notes: [{ midi: 60, step: 0, len: 4 }] }, { program: 33, muted: true, notes: [{ midi: 36, step: 0, len: 8 }] }]);
	t.regex(text, /\/p33\/m\//);
	const back = decode(text);
	t.is(back[1].muted, true);
	t.falsy(back[0].muted);
	t.is(encode(back), text);
});
