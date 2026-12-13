// Playtest issues 2 (Songs, swing) and 3 (scale finder). Run on the site's origin:
//   node tools/check.mjs <origin>/ex/songs/004-gypsy-woman-the-riff tools/checks/playtest-lessons.js   (every value true when it holds)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = {};
const base = location.pathname.replace(/\/ex\/.*$/, "");
const get = async (p) => (await fetch(base + p)).text();
// Songs: one band's round passing must not finish a page with two
const bands = [...document.querySelectorAll("#content jam-band")];
out.twoBands = bands.length === 2;
const done = () => JSON.parse(localStorage.getItem("ostinato:progress") || "{}").steps?.["ex/songs/004-gypsy-woman-the-riff"]?.doneAt;
bands[0].dispatchEvent(new CustomEvent("jam:end", { bubbles: true, detail: { bars: 4, full: 4, passed: true } }));
await sleep(300);
out.halfIsNotDone = !done();
bands[1].dispatchEvent(new CustomEvent("jam:end", { bubbles: true, detail: { bars: 4, full: 4, passed: true } }));
await sleep(300);
out.bothIsDone = !!done();
return out;
