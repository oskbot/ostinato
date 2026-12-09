// Does the app still play as before? Five flows, each on its own page, through tools/check.mjs with FLOW=1:
//   playing  notes:play (a chord, an arpeggio) and four taps on the dock's keys
//   loop     the dock's loop (notes:play with loop) for 3 s, then notes:stop
//   layer    home: play a phrase, ↻ loop it, record a layer over it, hear both
//   sketch   the Sketchpad: add a chord and two notes, play the clip
//   band     the band in a lesson, 4 s
//   shown    home: play a phrase, tap ↻: each pass lands in the scratch as app notes, falling view and staff alike
// A flow that returns { error } fails the run (exit 1).
// Each returns when its notes landed on the audio clock (ms from the first) and a few counts.
// Usage: node tools/flow-suite.mjs <url>             print what each flow heard
//        node tools/flow-suite.mjs <base-url> <url>  run both and compare: same onsets within
//                                                    60 ms, counts within 15%; exits 1 on a difference
// Urls are a site root without the trailing slash: https://oskbot.github.io/ostinato, http://127.0.0.1:4729
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const COMMON = `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rel = (a) => (a.length ? a.map((t) => t - a[0]) : a);
const key = async (midi, ms = 180) => {
	const el = document.querySelector('piano-app piano-note[midi="' + midi + '"]');
	if (!el) return false;
	const r = el.getBoundingClientRect();
	const at = { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height - 8, pointerId: 7, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1 };
	el.dispatchEvent(new PointerEvent("pointerdown", at));
	await sleep(ms);
	el.dispatchEvent(new PointerEvent("pointerup", { ...at, buttons: 0 }));
	return true;
};
`;

const FLOWS = {
	playing: ["/", `
let ons = 0; document.addEventListener("noteon", () => ons++, true);
const s1 = captureSchedule(1500);
playNotes([60, 64, 67], 0); await sleep(400); playNotes([62, 65, 69], 150);
const a = await s1;
await sleep(500);
const s2 = captureSchedule(1500);
for (const m of [60, 62, 64, 65]) { await key(m); await sleep(120); }
return { notesPlay: rel(a), taps: rel(await s2), noteons: ons };`],
	loop: ["/", `
const s = captureSchedule(3000);
document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [60, 64, 67], gap: 200, duration: 900, loop: true } }));
const a = await s;
document.dispatchEvent(new CustomEvent("notes:stop"));
return { loop: rel(a), afterStop: (await captureSchedule(1500)).length };`],
	layer: ["/", `
for (const m of [60, 64, 67, 72]) { await key(m, 200); await sleep(150); }
await sleep(300);
const b = document.querySelector('scratch-loop button[name="loop"]');
if (!b || b.hidden) return { error: "no loop button" };
b.click();
const loop = await captureSchedule(3000);
b.click(); await sleep(300);
const rec = document.querySelector('scratch-loop button[name="record"]');
if (!rec) return { loop: loop.length, error: "no record button" };
rec.click();
for (const m of [48, 55]) { await key(m, 250); await sleep(300); }
await sleep(3000);
const both = await captureSchedule(3000);
document.dispatchEvent(new CustomEvent("notes:stop"));
return { loop: loop.length, loopPlusLayer: both.length, layers: document.querySelectorAll('scratch-loop [name="layers"] li, scratch-loop [name="layers"] button').length };`],
	shown: ["/", `
for (const m of [60, 64, 67, 72]) { await key(m, 200); await sleep(150); }
await sleep(300);
const b = document.querySelector('scratch-loop button[name="loop"]');
if (!b || b.hidden) return { error: "no loop button" };
tap('scratch-loop button[name="loop"]');
const app = (el) => document.querySelector("note-scratch " + el).notes.filter((n) => n.source === "app").length;
await sleep(1500);
const first = app("note-fall");
await sleep(2500);
const later = app("note-fall"), staff = app("note-trail");
document.dispatchEvent(new CustomEvent("notes:stop"));
const r = { first, later, staff };
if (!(first > 0 && later > first && staff === later)) r.error = "the loop's notes don't show in the scratch";
return r;`],
	sketch: ["/tools/sketchpad", `
const sp = document.querySelector("sketch-pad");
document.dispatchEvent(new CustomEvent("clip:add", { detail: { midi: [60, 64, 67] } }));
await sleep(300);
document.dispatchEvent(new CustomEvent("clip:add", { detail: { notes: [{ midi: 62, step: 2, len: 2 }, { midi: 65, step: 6, len: 2 }] } }));
await sleep(500);
const p = sp.querySelector('button[name="play"]');
const s = captureSchedule(3000);
p.click();
const a = await s;
p.click();
return { sketch: rel(a), notes: sp.clip?.notes?.length, hash: location.hash };`],
	band: ["/ex/practice/007-jam-with-the-band", `
const p = document.querySelector('jam-band button[name="play"]');
const s = captureSchedule(4000);
p.click();
const a = await s;
p.click();
return { band: rel(a) };`],
};

const here = path.dirname(new URL(import.meta.url).pathname);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "flow-suite-"));
function run(base) {
	const out = {};
	for (const [name, [page, body]] of Object.entries(FLOWS)) {
		const file = path.join(tmp, `${name}.js`);
		fs.writeFileSync(file, COMMON + body);
		const text = execFileSync(process.execPath, [path.join(here, "check.mjs"), base.replace(/\/$/, "") + page, file], { env: { ...process.env, FLOW: "1" }, encoding: "utf8" });
		try {
			out[name] = JSON.parse(text.split("\nconsole:")[0]);
		} catch {
			out[name] = { error: text.slice(0, 300) };
		}
	}
	return out;
}

function same(u, v) {
	if (Array.isArray(u) && typeof u[0] === "number") {
		if (!Array.isArray(v)) return false;
		const slack = Math.max(1, u.length * 0.15);
		return Math.abs(u.length - v.length) <= slack && u.filter((t) => !v.some((w) => Math.abs(w - t) <= 60)).length <= slack;
	}
	if (typeof u === "number") return typeof v === "number" && Math.abs(u - v) <= Math.max(1, u * 0.15);
	return JSON.stringify(u) === JSON.stringify(v);
}

const [a, b] = process.argv.slice(2);
if (!a) {
	console.log("usage: node tools/flow-suite.mjs <url> [<url to compare>]");
	process.exit(2);
}
const first = run(a);
if (!b) {
	console.log(JSON.stringify(first, null, 1));
	process.exit(Object.values(first).some((r) => r.error) ? 1 : 0);
}
const second = run(b);
let bad = 0;
for (const [flow, r] of Object.entries(first))
	for (const [k, u] of Object.entries(r)) {
		const ok = same(u, second[flow]?.[k]);
		bad += !ok;
		console.log(`${ok ? "same" : "DIFF"} ${flow}.${k}: ${String(JSON.stringify(u)).slice(0, 70)} | ${String(JSON.stringify(second[flow]?.[k])).slice(0, 70)}`);
	}
process.exit(bad ? 1 : 0);
