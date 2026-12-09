// Pins where the dock's device row opens: ⚙ always opens it on the Instrument, whole and in the
// middle (its neighbours peek in where the row scrolls), the same the second time, folded or not;
// the transposed badge opens it on the Note effect. The page never scrolls sideways.
// Prints PASS/FAIL lines, exits 1 on any FAIL.
// Usage: node tools/device-row-check.mjs <base-url> [pages, default ",ex/practice/001-triad-c-major,ex/intro/003-the-white-keys"] [sizes, default 320x568,390x844,1280x800]
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const [given, pagesArg = ",ex/practice/001-triad-c-major,ex/intro/003-the-white-keys", sizesArg = "320x568,390x844,1280x800"] = process.argv.slice(2);
if (!given) (console.error("usage: node tools/device-row-check.mjs <base-url> [pages] [sizes]"), process.exit(2));
const base = given.replace(/\/$/, "");
const check = fileURLToPath(new URL("./check.mjs", import.meta.url));

const BODY = `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const a = document.querySelector("piano-app");
const f = a.querySelector('form[name="settings"]');
const gear = a.querySelector('menu [name="sound"]');
const at = (name) => {
	const fr = f.getBoundingClientRect(), d = f.querySelector('section[name="' + name + '"]').getBoundingClientRect();
	return { whole: d.left >= fr.left - 1 && d.right <= fr.right + 1, off: Math.round(d.left + d.width / 2 - (fr.left + fr.width / 2)), fits: f.scrollWidth <= f.clientWidth };
};
const page = () => ({ docW: document.documentElement.scrollWidth, vw: innerWidth, body: document.body.scrollLeft });
const out = {};
gear.click(); await sleep(500);
out.first = at("instrument");
out.rowH = Math.round(a.querySelector('section[name="devices"]').getBoundingClientRect().height); // as it opens, before a transposed note effect makes it taller
gear.click(); await sleep(150);
f.scrollLeft = 0;
a.removeAttribute("folded"); await sleep(300);
gear.click(); await sleep(500);
out.again = at("instrument");
gear.click(); await sleep(150);
a.setAttribute("transpose", "2"); await sleep(150);
a.querySelector('menu [name="key"]').click(); await sleep(500);
out.badge = at("note-fx");
out.page = page();
// every control in the open row is a 44px tap (a checkbox counts by its label), and the row has an accessible name each
const row = a.querySelector('section[name="devices"]');
out.small = [...row.querySelectorAll("button, select, input, a")].filter((e) => e.getBoundingClientRect().width).map((e) => {
	const r = (e.closest("label") || e).getBoundingClientRect();
	const name = e.getAttribute("aria-label") || e.labels?.[0]?.textContent.trim() || e.textContent.trim() || e.title;
	return r.width < 43.5 || r.height < 43.5 || !name ? e.localName + "[" + (e.name || "") + "] " + Math.round(r.width) + "x" + Math.round(r.height) + (name ? "" : " no name") : "";
}).filter(Boolean);
// the page changing under the open row (a quest ticking) must leave the keys open and visible
a.querySelector('menu [name="key"]').click(); await sleep(100);
document.getElementById("content").append(document.createElement("i")); await sleep(600);
const k = a.querySelector("piano-keys").getBoundingClientRect();
out.keys = { folded: a.hasAttribute("folded"), h: Math.round(k.height), bottom: Math.round(k.bottom), vh: innerHeight };
return out;
`;

let fails = 0;
const say = (ok, what) => (console.log(`${ok ? "PASS" : "FAIL"} ${what}`), ok || fails++);
for (const page of pagesArg.split(",")) {
	for (const size of sizesArg.split(",")) {
		const res = execFileSync("node", [check, `${base}/${page}`, BODY], { env: { ...process.env, SIZE: size, MOBILE: Number(size.split("x")[0]) < 600 ? "1" : "" }, encoding: "utf8" });
		const r = JSON.parse(res.slice(res.indexOf("{"), res.lastIndexOf("}") + 1));
		const where = `/${page} ${size}`;
		// whole on screen, and in the middle unless everything fits (then it's where the chain puts it)
		const good = (p) => p.whole && (p.fits || Math.abs(p.off) <= 2);
		say(good(r.first), `${where}: ⚙ opens on the Instrument (${JSON.stringify(r.first)})`);
		say(good(r.again) && r.again.off === r.first.off, `${where}: and the same the second time (${JSON.stringify(r.again)})`);
		say(good(r.badge), `${where}: the transposed badge opens on the Note effect (${JSON.stringify(r.badge)})`);
		say(!r.small.length, `${where}: every control in the row is a 44px tap with a name (${r.small.join("; ") || "ok"})`);
		say(r.rowH <= 182, `${where}: the row is ${r.rowH}px, no taller than 182`);
		say(!r.keys.folded && r.keys.h > 0 && r.keys.bottom <= r.keys.vh, `${where}: the keys stay open and visible when the page changes under the open row (${JSON.stringify(r.keys)})`);
		say(r.page.docW === r.page.vw && r.page.body === 0, `${where}: the page doesn't scroll sideways (${JSON.stringify(r.page)})`);
	}
}
process.exit(fails ? 1 : 0);
