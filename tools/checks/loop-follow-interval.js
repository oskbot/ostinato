// A loop an interval page's Play button took over follows the page: another key, then another interval,
// plays the new notes from the next pass. Run: FLOW=1 node tools/check.mjs <site>/library/intervals/major-3rd tools/checks/loop-follow-interval.js
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
localStorage.setItem("ostinato:device", JSON.stringify({ $type: "org.internet4000.ostinato.device", v: 1, input: "screen" }));
document.dispatchEvent(new CustomEvent("input:change", { detail: { input: "screen" } }));
await sleep(300);
const on = [];
document.addEventListener("noteon", (e) => on.push({ at: performance.now(), midi: e.detail.midi ?? e.detail.number }), true);
const shown = () => String(document.querySelector("menu.hear loop-toggle").notes).split(/[\s,]+/).map(Number);
const heard = () => [...new Set(on.slice(-4).map((x) => x.midi))].sort();
const sameSet = (a, b) => a.length === b.length && a.every((m, i) => m === [...b].sort()[i]);
tap("menu.hear loop-toggle button"); // start a loop, then take it over with Play apart
await sleep(1500);
tap("menu.hear button");
await sleep(3000);
const first = shown();
const result = {};
[...document.querySelectorAll("[popover] button")].find((b) => b.textContent.trim() === "D").click();
await sleep(6000);
const second = shown();
result.key = { shown: second, heard: heard(), ok: !sameSet(first, second) && sameSet(heard(), second) };
document.querySelector('a[rel="next"]').click();
await sleep(6000);
const third = shown();
result.interval = { shown: third, heard: heard(), url: location.pathname, ok: !sameSet(second, third) && sameSet(heard(), third) };
result.ok = result.key.ok && result.interval.ok;
return result;
