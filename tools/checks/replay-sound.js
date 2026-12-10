// A take plays back on the sound it was played on: pick GM 33 (a bass), play 4 keys, then
//  1. the home loop sounds as 33 (also after the dock goes back to piano)
//  2. after a reload (a fresh page on ?r=<id>) the take's ▶ replay sends program 33, with the dock on piano
//  3. the Sketchpad's Edit (?r=<id>) opens the take's clip on program 33
// Run: FLOW=1 node tools/check.mjs <url> tools/checks/replay-sound.js   (ok: true when all three hold)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = async (k, t) => { const o = { key: k, code: "Key" + k.toUpperCase(), bubbles: true }; document.dispatchEvent(new KeyboardEvent("keydown", o)); await sleep(t); document.dispatchEvent(new KeyboardEvent("keyup", o)); };
const sel = (id) => document.dispatchEvent(new CustomEvent("sound:select", { detail: { id } }));
sel("gm-33");
await sleep(500);
for (const k of ["a", "s", "d", "f"]) { await key(k, 200); await sleep(100); }
await sleep(4500);
const heard = captureNotes(2000);
tap("scratch-loop button");
await heard;
const l = document.querySelector("scratch-loop");
const loop = l.program;
tap("scratch-loop button"); // stop
sel("gm-0");
await sleep(500);
l.start();
const loopAfter = l.program;
tap("scratch-loop button");
const id = sessionStorage.getItem("ostinato:recording");
document.dispatchEvent(new Event("visibilitychange"));
Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
document.dispatchEvent(new Event("visibilitychange"));
await sleep(1500);
const open = (path) => new Promise((ok) => { const f = document.createElement("iframe"); f.style.cssText = "position:fixed;left:0;top:0;width:900px;height:900px"; f.src = path; f.onload = () => setTimeout(() => ok(f), 3000); document.body.append(f); });
// reload path: a new page on the saved take, dock on piano, ▶ replays
const base = location.pathname;
const f1 = await open(base + "?r=" + id);
const w = f1.contentWindow;
const sent = [];
const pa = w.document.querySelector("piano-audio");
const mm = pa.midiMessage.bind(pa);
pa.midiMessage = (b) => { if ((b[0] & 0xf0) === 0xc0) sent.push(b[1]); return mm(b); };
const saved = await readRecording(id); const dockProgram = pa.selectedSoundId;
w.document.querySelector("note-scratch [name=play]")?.click();
await sleep(2500);
const replay = sent; const dbg = [!!w.document.querySelector("note-scratch"), w.document.querySelector("note-scratch")?.hasAttribute("saved"), w.document.querySelector("note-scratch [name=play]")?.getAttribute("aria-pressed"), w.location.href, id];
f1.remove();
// Sketchpad Edit path
const f2 = await open(base.replace(/\/$/, "") + "/tools/sketchpad?r=" + id);
const pad = f2.contentWindow.document.querySelector("sketch-pad");
const edit = pad?.clip?.program;
f2.remove();
return JSON.stringify({ saved: saved && [saved.tracks[0].prog, saved.tracks[0].sounds, saved.tracks[0].notes.length], dbg, loop, loopAfter, dockProgram, replay, edit, ok: loop === 33 && loopAfter === 33 && replay.includes(33) && edit === 33 });
