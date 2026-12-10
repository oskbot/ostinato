// peaks: every voice makes two ramps from 0, its own amp envelope (gm-voice adsr) first, then a constant 0.22; we keep the first of each
const peaks = [];
const AP = AudioParam.prototype;
const lin = AP.linearRampToValueAtTime;
const sv = AP.setValueAtTime;
const zero = new WeakSet();
AP.setValueAtTime = function (v, t) { if (v === 0) zero.add(this); return sv.call(this, v, t); };
AP.linearRampToValueAtTime = function (v, t) { if (zero.has(this) && v > 0 && v < 0.5) { peaks.push(v); zero.delete(this); } return lin.call(this, v, t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 50 && !(document.querySelector("piano-audio")?.audioContext); i++) await sleep(200);
const lay = document.querySelector("piano-layout");
const pa = document.querySelector("piano-audio");
const marks = [];
const orig = pa.noteOn.bind(pa);
pa.noteOn = (c, m, v) => (marks.push(m + ":" + v), orig(c, m, v));
const taken = async (fn, ms) => { const n = peaks.length; await fn(); await sleep(ms); return peaks.slice(n); };
// quietest to loudest as a ratio of the loudest: the same whatever sound plays
const shape = (a) => { const b = a.filter((_, i) => i % 2 === 0).slice(0, 3); const x = Math.max(...b); return b.map((p) => Math.round((p / x) * 100) / 100); };
const plan = [[60, 30, 150], [64, 70, 500], [67, 127, 300]];
const live = await taken(async () => {
  for (const [m, v, len] of plan) {
    lay.playNote({ midi: m, velocity: v, source: "t" + m });
    await sleep(len);
    lay.stopNote({ midi: m, source: "t" + m });
    await sleep(250);
  }
}, 100);
const liveMarks = marks.slice(); marks.length = 0;
await sleep(3000);
const id = (await new Promise((res) => { const r = indexedDB.open("ostinato"); r.onsuccess = () => { const g = r.result.transaction("recordings").objectStore("recordings").getAllKeys(); g.onsuccess = () => res(g.result); }; }))[0];
// the loop (↻): the last phrase, on the band's sounds
const lp = document.querySelector("scratch-loop");
const loop = await taken(() => lp.$b.click(), 3500);
lp.stop?.();
document.dispatchEvent(new CustomEvent("notes:stop"));
await sleep(500);
history.replaceState(null, "", location.pathname + "?r=" + id);
// the take replay (home's Play)
const ns = document.createElement("note-scratch");
document.body.append(ns);
await sleep(1500);
marks.length = 0;
const replay = await taken(() => ns.$edit.click(), 3500);
const replayMarks = marks.slice();
ns.$edit.click();
// Sketchpad Edit: the same take in the Sketchpad, Play
const sp = document.createElement("sketch-pad");
sp.setAttribute("link", "");
document.body.append(sp);
await sleep(2000);
const sketch = await taken(() => sp.$play.click(), 4000);

const r = { liveMarks, replayMarks, live: shape(live), loop: shape(loop), replay: shape(replay), sketch: shape(sketch), counts: [live.length, loop.length, replay.length, sketch.length] };
return r;
