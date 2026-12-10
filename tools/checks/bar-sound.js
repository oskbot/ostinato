// The piano bar names the sound the keys play, as a button that opens the picker: "Acoustic Grand Piano", then "Electric Bass" after picking GM 33.
// Run: node tools/check.mjs <url> tools/checks/bar-sound.js   (ok: true when it holds)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = () => document.querySelector('piano-app > menu button[name="instrument"]');
const first = b()?.textContent.trim();
document.dispatchEvent(new CustomEvent("sound:select", { detail: { id: "gm-33" } }));
await sleep(500);
const second = b()?.textContent.trim();
const h = b()?.getBoundingClientRect().height;
b()?.click();
await sleep(300);
const open = document.querySelector("piano-app").hasAttribute("settings");
return JSON.stringify({ first, second, h, open, ok: first === "Acoustic Grand Piano" && second === "Electric Bass" && h >= 44 && open });
