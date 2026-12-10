// picks GM 33 (a bass), plays 4 keys, loops them; then the dock goes back to piano and the loop must still sound as 33
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = async (k, t) => { const o = { key: k, code: "Key" + k.toUpperCase(), bubbles: true }; document.dispatchEvent(new KeyboardEvent("keydown", o)); await sleep(t); document.dispatchEvent(new KeyboardEvent("keyup", o)); };
const sel = (id) => document.dispatchEvent(new CustomEvent("sound:select", { detail: { id } }));
sel("gm-33");
await sleep(500);
for (const k of ["a", "s", "d", "f"]) { await key(k, 200); await sleep(100); }
await sleep(4500);
const heard = captureNotes(2000);
tap("scratch-loop button");
const first = await heard;
const l = document.querySelector("scratch-loop");
const program = l.program;
tap("scratch-loop button"); // stop
sel("gm-0");
await sleep(500);
const again = captureNotes(2000);
l.start ? l.start() : tap("scratch-loop button");
const second = await again;
const rec = l.loop;
const p2 = l.program;
return JSON.stringify({ program, afterPianoBack: p2, stored: rec?.program, heard: first.length, heard2: second.length, ok: program === 33 && p2 === 33 && rec?.program === 33 });
