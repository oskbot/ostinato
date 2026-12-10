// A loop follows what you see: loop a scale on its page, change the key, then the scale: the next pass plays
// the new notes, no gap. Run: FLOW=1 node tools/check.mjs <site>/library/scales/hirajoshi tools/checks/loop-follow.js
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const on = [];
document.addEventListener("noteon", (e) => on.push({ at: performance.now(), midi: e.detail.midi ?? e.detail.number }), true);
const shown = () => (document.querySelector("scale-view key-map loop-toggle")?.getAttribute("notes") || "").split(/\s+/).map(Number);
const lastPass = (n) => on.slice(-n).map((x) => x.midi);
const same = (a, b) => a.length === b.length && a.every((m) => b.includes(m));
// you have said what you play on (else the page folds the keys when the view draws again)
localStorage.setItem("ostinato:device", JSON.stringify({ $type: "org.internet4000.ostinato.device", v: 1, input: "screen" }));
document.dispatchEvent(new CustomEvent("input:change", { detail: { input: "screen" } }));
await sleep(300);
tap("scale-view key-map loop-toggle button");
await sleep(4000);
const first = shown();
const out = { first: lastPass(6) };
const result = {};
// the key
document.querySelector('scale-view button[name="root"][value="D"]').click();
const keyAt = performance.now();
await sleep(9000);
const second = shown();
result.key = { shown: second, heard: lastPass(6), ok: !same(first, second) && same(lastPass(6), second.slice(0, 6)) };
// the scale
document.querySelector('a[rel="next"]').click();
const scaleAt = performance.now();
await sleep(9000);
const third = shown();
result.url = location.pathname; result.scale = { shown: third, heard: lastPass(6), ok: !same(second, third) && same(lastPass(6), third.slice(0, 6)) };
// no gap: no silence longer than the loop's own rest, across the changes
const gaps = on.slice(1).map((x, i) => x.at - on[i].at);
const sorted = [...gaps].sort((a, b) => a - b);
const beat = sorted[Math.floor(sorted.length / 2)];
result.gap = { beat: Math.round(beat), max: Math.round(Math.max(...gaps)), ok: Math.max(...gaps) < beat * 3.3 };
result.ok = result.key.ok && result.scale.ok && result.gap.ok;
return result;
