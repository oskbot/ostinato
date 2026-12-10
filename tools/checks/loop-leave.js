// Leaving home for the Sketchpad (header Project link) while the loop plays must not throw (Svelte state_unsafe_mutation
// from player:state during teardown), and the Sketchpad must come up whole: the dock's tempo and settings, the track's sound lent.
// Run: FLOW=1 node tools/check.mjs <url> tools/checks/loop-leave.js   (ok: true when it holds)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errs = [];
window.addEventListener("error", (e) => errs.push(String(e.message || e.error)));
window.addEventListener("unhandledrejection", (e) => errs.push(String(e.reason)));
const key = async (k, t) => { const o = { key: k, code: "Key" + k.toUpperCase(), bubbles: true }; document.dispatchEvent(new KeyboardEvent("keydown", o)); await sleep(t); document.dispatchEvent(new KeyboardEvent("keyup", o)); };
const q = (s) => document.querySelector(s);
document.dispatchEvent(new CustomEvent("sound:select", { detail: { id: "gm-33" } }));
await sleep(400);
for (const k of ["a", "s", "d", "f"]) { await key(k, 200); await sleep(100); }
await sleep(4500);
tap("scratch-loop button");
await sleep(1500);
for (const k of ["h", "j", "k"]) { await key(k, 200); await sleep(300); }
await sleep(2500);
const a = q("span[name=project] a");
a?.click();
await sleep(3500);
const pa = q("piano-audio");
const bar = [...document.querySelectorAll("piano-app menu > *")].map((e) => e.getAttribute("name"));
const r = { here: location.pathname, errs, bar: bar.join(","), lent: pa?._lent, snd: pa?.selectedSoundId };
r.ok = !!a && r.here.includes("sketchpad") && !errs.length && bar.includes("tempo") && bar.includes("sound") && !!r.lent;
return JSON.stringify(r);
