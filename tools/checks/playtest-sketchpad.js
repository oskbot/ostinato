// Playtest issues 1+2 in the Sketchpad: Save with no notes says why; the state is always shown; a drum track's List
// names its drums; the Tracks popover with 8 tracks keeps every row, Add a track and Sound in reach at 320x568.
// Run: SIZE=320x568 MOBILE=1 node tools/check.mjs <origin>/tools/sketchpad tools/checks/playtest-sketchpad.js   (every value true when it holds)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const q = (s) => document.querySelector(s);
const pad = q("sketch-pad");
const out = {};
await sleep(800);
// 1: empty pad: Share opens, Save as audio/MIDI are off and the reason is on screen; the state line says so
const share = pad.querySelector('[name="share"]');
share.click();
await sleep(300);
const menu = pad.querySelector('[name="share-menu"]');
const audio = menu.querySelector('[name="save-audio"]'), midi = menu.querySelector('[name="save-midi"]');
out.menuOpens = menu.matches(":popover-open");
out.saveOff = !!audio?.disabled && !!midi?.disabled;
out.reason = /Nothing to save yet/.test(menu.innerText);
menu.hidePopover();
out.stateEmpty = /No notes yet|Record, play/.test(pad.querySelector("sketch-stage > output").value);
// state after notes, long after the news has gone
pad.set({ ...pad.clip, notes: [{ midi: 60, step: 0, len: 2 }, { midi: 64, step: 4, len: 2 }] });
await sleep(5600);
out.stateNotes = /2 notes/.test(pad.querySelector("sketch-stage > output").value);
out.saveOn = (share.click(), await sleep(200), !pad.querySelector('[name="save-audio"]').disabled);
menu.hidePopover();
// 4: a drum track's list
pad.set({ ...pad.clip, drums: true, notes: [{ midi: 36, step: 0, len: 1 }, { midi: 38, step: 4, len: 1 }] });
pad.setView("list");
await sleep(300);
const list = pad.querySelector("sketch-list").innerText;
out.drumNames = /Kick/.test(list) && /Snare/.test(list) && !/C3|D3/.test(list);
out.beats = /beat 1/.test(list) && /beat 2/.test(list);
pad.setView("roll");
// 5: eight tracks, popover capped and scrolling
pad.set({ ...pad.clip, drums: false });
for (let i = 0; i < 7; i++) pad.addTrack();
await sleep(300);
pad.querySelector('button[name="track"]').click();
await sleep(400);
const sec = pad.querySelector('section[name="tracks"]');
const r = sec.getBoundingClientRect();
out.rows = sec.querySelectorAll('[name="row"]').length;
out.fits = r.bottom <= innerHeight + 0.5 && r.top >= 0;
const reach = async (el) => { el.scrollIntoView({ block: "nearest" }); await sleep(100); const b = el.getBoundingClientRect(); const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return b.height >= 44 && b.bottom <= innerHeight && !!hit && el.contains(hit) || hit === el; };
let all = true;
for (const row of sec.querySelectorAll('[name="row"] label')) all = (await reach(row)) && all;
out.allRows = all;
out.add = await reach(sec.querySelector('button[name="add-track"]'));
out.sound = await reach(sec.querySelector('select[name="sound"]'));
return out;
