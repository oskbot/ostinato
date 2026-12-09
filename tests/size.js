import test from "ava";
import fs from "node:fs";
import path from "node:path";

// No JS file in src/lib over 30 KB: past that a file is hard to read and to edit whole (the
// read tool truncates at 50 KB). Split a fat element into modules of its own: styles, and
// groups of methods put on the class with src/lib/mixin.js (see sketch-pad.js).
const CAP = 30 * 1024;
// files over the cap today, with the bytes they may not grow past. This list only shrinks:
// lower a number when a file gets smaller, take a file off once it's under the cap.
const ALLOWED = {};

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith(".js") ? [path.join(dir, e.name)] : []));
const sizes = Object.fromEntries(walk("src/lib").map((f) => [f, fs.statSync(f).size]));

test("every src/lib JS file is under 30 KB, or on the allow-list and no bigger than it was", (t) => {
	t.deepEqual(Object.entries(sizes).filter(([f, s]) => s > (ALLOWED[f] ?? CAP)).map(([f, s]) => `${f}: ${s} B`), []);
});

test("the allow-list only shrinks: a file under the cap comes off it", (t) => {
	t.deepEqual(Object.keys(ALLOWED).filter((f) => !(sizes[f] > CAP)), []);
});
