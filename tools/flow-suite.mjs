// Does the app still play as before? Each flow on its own page, through tools/check.mjs with FLOW=1:
//   playing  notes:play (a chord, an arpeggio) and four taps on the dock's keys
//   loop     the dock's loop (notes:play with loop) for 3 s, then notes:stop
//   layer    a studio step (↻ on a tap): play a phrase, ↻ loop it, record a layer over it, hear both; what Save as MIDI would write
//   shown    a studio step: play a phrase, tap ↻: each pass lands in the scratch as app notes, falling view and staff alike
//   stopbar  the stop that shows while something loops: the header's, the dock's (and its label), a loop-toggle's aria-pressed,
//            for a dock loop, home's ↻ on a studio step, and one toggle taken over by another
//   answer   home: tap a phrase, pause, it loops; play over a pass, that's a layer; go quiet and it lets go
//   sketch   the Sketchpad: add a chord and two notes, play the clip; what Save as MIDI would write
//   record   the Sketchpad: Record, a bar's count-in, four keys, Stop, then play what it kept
//   band     the band in a lesson (a chord loop), 4 s
//   riff     the band playing a riff (Gypsy Woman, two parts left to you), 4 s
//   over     a sound (notes:play) asked for while the band plays: it rides the band's clock
//   tap      a tap-along step: count-in and the drums under you, 4 s
//   quiz     an ear quiz's Listen: hidden notes, nothing lit
//   carry    a studio step's loop goes on into the Project view (the header's Project) with no gap, the Sketchpad's Play
//            its stop; from the next pass the Sketchpad plays it as drawn, its playhead moving, the notes it draws heard; a band's page then stops it (landing 11: on live before it, the loop stops at the click)
//   replay   a saved take's ▶ (home on ?r=<id>, in a frame): its notes when they were played, lit as demo notes
// A flow that returns { error } fails the run (exit 1).
// What a flow heard is { on, p, d }: onsets (ms from the first), pitches (f<Hz> an oscillator,
// b<length>x<rate> a buffer, c a constant source) and pitch/length (ms, in 25 ms buckets).
// Usage: node tools/flow-suite.mjs <url>             print what each flow heard
//        node tools/flow-suite.mjs <base-url> <url>  run both and compare: same onsets within
//                                                    60 ms, same pitches and lengths, counts within
//                                                    15%; exits 1 on a difference
// Urls are a site root without the trailing slash: https://oskbot.github.io/ostinato, http://127.0.0.1:4729
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const COMMON = `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rel = (a) => (a.length ? a.map((t) => t - a[0]) : a);
const heard = (ns) => ({ on: rel(ns.map((n) => n.at)), p: ns.map((n) => n.p).sort(), d: ns.map((n) => n.p + "/" + (n.dur == null ? "-" : Math.round(n.dur / 25) * 25)).sort() });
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
// what Save as MIDI would write, without its name (a scratch's carries the time)
const spec = (s, exact) => s && { bpm: Math.round(s.bpm), beats: s.beats, tracks: s.tracks.map((t) => ({ program: t.program, drums: !!t.drums, n: t.notes.length, notes: exact ? t.notes.map((n) => [n.tick, n.dur, n.midi, n.vel].join(":")) : t.notes.map((n) => String(n.midi)).sort() })) };
`;

const FLOWS = {
	playing: ["/", `
let ons = 0; document.addEventListener("noteon", () => ons++, true);
const s1 = captureNotes(1500);
playNotes([60, 64, 67], 0); await sleep(400); playNotes([62, 65, 69], 150);
const a = await s1;
await sleep(500);
const s2 = captureNotes(1500);
for (const m of [60, 62, 64, 65]) { await key(m); await sleep(120); }
return { notesPlay: heard(a), taps: heard(await s2), noteons: ons };`],
	loop: ["/", `
const s = captureNotes(3000);
document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [60, 64, 67], gap: 200, duration: 900, loop: true } }));
const a = await s;
document.dispatchEvent(new CustomEvent("notes:stop"));
return { loop: heard(a), afterStop: (await captureSchedule(1500)).length };`],
	layer: ["/ex/studio/001-loop-a-bass-line", `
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
const saved = spec(document.querySelector("scratch-loop").spec?.(), false);
document.dispatchEvent(new CustomEvent("notes:stop"));
return { loop: loop.length, loopPlusLayer: both.length, layers: document.querySelectorAll('scratch-loop [name="layers"] li, scratch-loop [name="layers"] button').length, spec: saved };`],
	shown: ["/ex/studio/001-loop-a-bass-line", `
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
	answer: ["/", `
const sl = document.querySelector("scratch-loop");
for (const m of [60, 64, 67, 64, 72]) { await key(m, 200); await sleep(150); }
await sleep(400);
const early = !!sl.playing;
const sched = await captureSchedule(2500);
const looping = !!sl.playing;
for (const m of [72, 76, 79]) { await key(m, 150); await sleep(200); }
const t = performance.now();
while (!sl.layerCount?.() && performance.now() - t < 6000) await sleep(100);
const layered = sl.layerCount?.() || 0;
const t2 = performance.now();
while (sl.playing && performance.now() - t2 < 15000) await sleep(200);
const r = { early, looping, heard: sched.length > 0, layered, letGo: !sl.playing };
if (early || !looping || !r.heard || layered !== 1 || sl.playing) r.error = "home did not answer, layer and let go";
return r;`],
	stopbar: ["/ex/studio/001-loop-a-bass-line", `
const head = () => { const b = document.querySelector('header span[name="loop"] > button[name="stop"]'); return b && !b.hidden ? b.getAttribute("aria-label") : null; };
const dock = () => { const b = document.querySelector('piano-app [name="loop"]'); return b && !b.hidden ? b.getAttribute("aria-label").replace(/\\d+:\\d\\d.*$/, "TIME") : null; };
const seen = () => ({ head: head(), dock: dock() });
const r = {};
await sleep(500);
r.idle = seen();
// a dock loop, labelled, then notes:stop
document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [60, 64, 67], gap: 200, duration: 600, loop: true, label: "C major" } }));
await sleep(800); r.dock = seen();
document.dispatchEvent(new CustomEvent("notes:stop"));
await sleep(500); r.dockStopped = seen();
// home's ↻ on a studio step, then its stop
for (const m of [60, 64, 67, 72]) { await key(m, 200); await sleep(150); }
await sleep(300);
const b = document.querySelector('scratch-loop button[name="loop"]');
if (!b || b.hidden) return { ...r, error: "no loop button" };
b.click();
await sleep(1200); r.home = seen();
document.querySelector('header span[name="loop"] > button[name="stop"]').click();
await sleep(600); r.homeStopped = seen();
// a loop-toggle taken over by a second one (made here, as a lesson's would be)
const mk = (notes, label) => { const t = document.createElement("loop-toggle"); t.setAttribute("notes", notes); t.setAttribute("gap", "300"); t.setAttribute("label", label); document.querySelector("#content").append(t); return t; };
const t1 = mk("60 64 67", "First"), t2 = mk("62 65 69", "Second");
const on = () => [t1, t2].map((t) => t.querySelector("button").getAttribute("aria-pressed"));
await sleep(200);
t1.querySelector("button").click();
await sleep(1000); r.t1 = { ...seen(), pressed: on() };
t2.querySelector("button").click();
await sleep(1000); r.t2 = { ...seen(), pressed: on() };
t2.querySelector("button").click();
await sleep(600); r.toggled = { ...seen(), pressed: on() };
document.dispatchEvent(new CustomEvent("notes:stop"));
t1.remove(); t2.remove();
return r;`],
	sketch: ["/tools/sketchpad", `
const sp = document.querySelector("sketch-pad");
document.dispatchEvent(new CustomEvent("clip:add", { detail: { midi: [60, 64, 67] } }));
await sleep(300);
document.dispatchEvent(new CustomEvent("clip:add", { detail: { notes: [{ midi: 62, step: 2, len: 2 }, { midi: 65, step: 6, len: 2 }] } }));
await sleep(500);
const p = sp.querySelector('button[name="play"]');
const s = captureNotes(3000);
p.click();
const a = await s;
p.click();
return { sketch: heard(a), notes: sp.clip?.notes?.length, hash: location.hash, spec: spec(sp.spec(), true) };`],
	record: ["/tools/sketchpad", `
const sp = document.querySelector("sketch-pad");
const r = sp.querySelector('button[name="record"]');
const s = captureNotes(2400);
r.click();
const count = await s;
await sleep(600);
for (const m of [60, 62, 64, 65]) { await key(m, 200); await sleep(250); }
await sleep(300);
r.click();
await sleep(500);
const kept = sp.clip?.notes?.map((n) => n.midi) || [];
const p = sp.querySelector('button[name="play"]');
const s2 = captureNotes(3000);
p.click();
const a = await s2;
p.click();
const r2 = { countIn: heard(count), kept, played: a.length };
if (kept.length < 4) r2.error = "the take kept " + kept.length + " notes";
return r2;`],
	band: ["/ex/practice/007-jam-with-the-band", `
const p = document.querySelector('jam-band button[name="play"]');
const s = captureNotes(4000);
p.click();
const a = await s;
p.click();
return { band: heard(a) };`],
	riff: ["/ex/songs/003-gypsy-woman-take-turns", `
const p = document.querySelector('jam-band button[name="play"]');
const s = captureNotes(3850); // not 4000: a riff note lands on 4 s, in or out of the window by a hair
p.click();
const a = await s;
p.click();
return { riff: heard(a) };`],
	over: ["/ex/practice/007-jam-with-the-band", `
const p = document.querySelector('jam-band button[name="play"]');
p.click();
await sleep(3000);
const s = captureNotes(2000);
document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [72, 76, 79], gap: 300, duration: 400 } }));
const a = await s;
p.click();
return { over: heard(a) };`],
	tap: ["/ex/time/003-backbeat", `
const p = document.querySelector('beat-tap button[name="play"]');
const s = captureNotes(4000);
p.click();
const a = await s;
p.click();
return { tap: heard(a) };`],
	quiz: ["/ex/ear/001-major-or-minor", `
let lit = 0;
const s = captureNotes(2500);
document.querySelector('ear-quiz button[name="listen"]').click();
await sleep(300);
lit = document.querySelectorAll("piano-app piano-note[demo], piano-app piano-note[playing]").length;
const a = await s;
return { quiz: { on: rel(a.map((n) => n.at)) }, notes: a.length, lit };`],
	carry: ["/ex/studio/001-loop-a-bass-line", `
for (const m of [60, 64, 67, 72]) { await key(m, 200); await sleep(150); }
await sleep(300);
const b = document.querySelector('scratch-loop button[name="loop"]');
if (!b || b.hidden) return { error: "no loop button" };
b.click();
const s = captureSchedule(6000);
await sleep(2500);
const cut = 2500;
document.querySelector('header [name="project"] a')?.click();
const on = [...new Set(await s)];
const gaps = (a) => a.slice(1).map((t, i) => t - a[i]);
const before = on.filter((t) => t < cut), after = on.filter((t) => t >= cut - 200);
const r = { project: location.pathname.endsWith("/tools/sketchpad"), carried: document.querySelector('sketch-pad button[name="play"]')?.getAttribute("aria-pressed") === "true", notesAfter: on.some((t) => t > cut + 2000) };
r.noGap = r.notesAfter && Math.max(...gaps(after)) <= Math.max(...gaps(before)) + 60;
// the view: from the first pass after the move the Sketchpad plays what it draws, its playhead going through
const sp = document.querySelector("sketch-pad");
const t1 = performance.now();
while (!sp?.playing && performance.now() - t1 < 4000) await sleep(50);
r.view = !!sp?.playing;
const heads = [];
for (let i = 0; i < 10; i++) { heads.push(sp?.querySelector("piano-roll")?.getAttribute("step")); await sleep(120); }
r.playhead = new Set(heads.filter((x) => x != null && x !== "-1")).size >= 5;
const clips = sp?.all?.() || [];
const c = sp?.clip;
const stepMs = c ? (60000 / c.bpm) * (c.beats / c.steps) : 1;
const pass = Math.max(...clips.map((x) => x.steps * x.bars)) * stepMs;
const drawn = [...new Set(clips.filter((x) => !x.muted).flatMap((x) => x.notes.map((n) => Math.round((n.step * stepMs) % pass))))].sort((a, b) => a - b);
const got = [...new Set((await captureSchedule(Math.round(pass) + 200)).map((t) => Math.round(t / 10) * 10))];
const phases = [...new Set(got.map((t) => Math.round(((t - got[0]) % pass) / 10) * 10))].sort((a, b) => a - b);
const near = (x, list) => list.some((p) => Math.min(Math.abs(p - x), pass - Math.abs(p - x)) <= 40);
r.drawnIsHeard = !!drawn.length && phases.length >= Math.min(drawn.length, 2) && drawn.some((d0) => phases.every((q) => near((q + d0) % pass, drawn)));
// a page with its own music stops it
const a = Object.assign(document.createElement("a"), { href: location.pathname.split("/tools/")[0] + "/ex/practice/007-jam-with-the-band" });
document.querySelector("#content").append(a);
a.click();
await sleep(1500);
r.bandStops = (await captureSchedule(1500)).length === 0;
if (!(r.project && r.carried && r.noGap && r.view && r.playhead && r.drawnIsHeard && r.bandStops)) r.error = "the loop did not carry into the Project view";
return r;`],
	replay: ["/ex/intro/001-make-a-sound", `
// played on a lesson step, not home: home would answer the phrase with a loop, whose notes land in the take
for (const [m, gap] of [[60, 150], [64, 400], [67, 150], [72, 700], [67, 150]]) { await key(m, 200); await sleep(gap); }
const id = sessionStorage.getItem("ostinato:recording");
Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
document.dispatchEvent(new Event("visibilitychange"));
await sleep(1500);
const f = await new Promise((ok) => { const f = document.createElement("iframe"); f.style.cssText = "position:fixed;left:0;top:0;width:900px;height:900px"; f.src = location.pathname.split("/ex/")[0] + "/" + "?r=" + id; f.onload = () => setTimeout(() => ok(f), 3000); document.body.append(f); });
const w = f.contentWindow;
let lit = 0;
w.document.addEventListener("noteon", (e) => e.detail?.demo && lit++, true);
const s = w.captureNotes(4500);
w.document.querySelector("note-scratch [name=play]").click();
const a = await s;
const r = { replay: { on: rel(a.map((n) => n.at)), p: a.map((n) => n.p).sort() }, lit, pressed: w.document.querySelector("note-scratch [name=play]").getAttribute("aria-pressed") };
if (!a.length) r.error = "the replay played nothing";
return r;`],
};

const here = path.dirname(new URL(import.meta.url).pathname);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "flow-suite-"));
const only = (process.env.FLOWS || "").split(",").filter(Boolean);
function run(base) {
	const out = {};
	for (const [name, [page, body]] of Object.entries(FLOWS)) {
		if (only.length && !only.includes(name)) continue;
		const file = path.join(tmp, `${name}.js`);
		fs.writeFileSync(file, COMMON + body);
		let text = "";
		try {
			text = execFileSync(process.execPath, [path.join(here, "check.mjs"), base.replace(/\/$/, "") + page, file], { env: { ...process.env, FLOW: "1" }, encoding: "utf8" });
			out[name] = JSON.parse(text.split("\nconsole:")[0]);
		} catch (e) {
			out[name] = { error: String(text || e.message).slice(0, 300) };
		}
	}
	return out;
}

/* a and b hold the same strings, but for slack of them */
const sameBag = (a, b, slack) => {
	const left = b.slice();
	let miss = 0;
	for (const x of a) {
		const i = left.indexOf(x);
		if (i < 0) miss++;
		else left.splice(i, 1);
	}
	return miss <= slack && left.length <= slack;
};

function same(u, v) {
	if (Array.isArray(u) && typeof u[0] === "number") {
		if (!Array.isArray(v)) return false;
		const slack = Math.max(1, u.length * 0.15);
		return Math.abs(u.length - v.length) <= slack && u.filter((t) => !v.some((w) => Math.abs(w - t) <= 60)).length <= slack;
	}
	if (Array.isArray(u) && typeof u[0] === "string" && Array.isArray(v)) return sameBag(u, v, Math.max(1, u.length * 0.15));
	if (u && typeof u === "object" && !Array.isArray(u) && v && typeof v === "object" && "on" in u) return Object.keys(u).every((k) => same(u[k], v[k]));
	if (typeof u === "number") return typeof v === "number" && Math.abs(u - v) <= Math.max(1, u * 0.15);
	return JSON.stringify(u) === JSON.stringify(v);
}

const [a, b] = process.argv.slice(2);
if (!a) {
	console.log("usage: node tools/flow-suite.mjs <url> [<url to compare>]   (FLOWS=band,riff for some)");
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
