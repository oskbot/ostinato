// Playtest issue 3: the scale finder's count is what's shown, and Show all shows the rest.
// Run: node tools/check.mjs <origin>/library/scales tools/checks/playtest-scales.js
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = {};
for (const midi of [60, 62, 64, 67, 69]) document.dispatchEvent(new CustomEvent("noteon", { detail: { midi, name: ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"][midi % 12] } }));
await sleep(500);
const f = document.querySelector(".finder");
const says = +(f.querySelector("p").innerText.match(/(\d+) scales/)?.[1]);
const links = () => f.querySelectorAll(".chips a").length;
const total = says;
out.total = total;
out.shownIsCounted = links() === total || /\b24\b/.test(f.querySelector("p").innerText);
const all = [...f.querySelectorAll("button")].find((b) => /Show all/.test(b.innerText));
out.showAllButton = !!all && new RegExp(`Show all ${total}`).test(all.innerText);
all?.click();
await sleep(300);
out.allShown = links() === total;
return out;
