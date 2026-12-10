const pa = document.querySelector("piano-audio");
window.__v = [];
const orig = pa.noteOn.bind(pa);
pa.noteOn = (c, m, v) => { window.__v.push({ m, v, t: Math.round(performance.now()) }); return orig(c, m, v); };
const off0 = pa.noteOff.bind(pa);
pa.noteOff = (c, m) => { window.__v.push({ m, off: 1, t: Math.round(performance.now()) }); return off0(c, m); };
const lay = document.querySelector("piano-layout");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plan = [[60, 30, 150], [64, 70, 500], [67, 127, 300]];
const live = [];
for (const [m, v, len] of plan) {
  lay.playNote({ midi: m, velocity: v, source: "t" + m });
  await sleep(len);
  lay.stopNote({ midi: m, source: "t" + m });
  await sleep(250);
}
const liveLog = window.__v.slice(); window.__v.length = 0;
await sleep(3000);
const dbs = await new Promise((res) => { const r = indexedDB.open("ostinato"); r.onsuccess = () => { const g = r.result.transaction("recordings").objectStore("recordings").getAllKeys(); g.onsuccess = () => res(g.result); }; });

const id = dbs[0];
history.replaceState(null, "", location.pathname + "?r=" + id);
const ns = document.createElement("note-scratch");
document.body.append(ns);
await sleep(1500);
window.__v.length = 0;
ns.$edit.click();
await sleep(3500);
const vs = (l) => l.filter((x) => !x.off).map((x) => x.m + ":" + x.v).join(" ");
const len = (l) => l.filter((x) => x.off).map((x, i) => x.t - l.filter((y) => !y.off)[i].t);
return { live: vs(liveLog), replay: vs(window.__v), liveLen: len(liveLog), replayLen: len(window.__v) };
