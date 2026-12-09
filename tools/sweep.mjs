// Open pages at phone sizes and report anything that makes a page scroll sideways
// or sticks out past the screen (ignoring things inside their own horizontal scroller),
// and tap targets under 24px (disabled inputs don't count).
// Usage: node tools/sweep.mjs <base-url> [routes] [widths, default 320,360,390,430]
// routes: - or "" (or nothing): every page in this checkout's build/ (`npx vite build` first);
//         changed: the pages your branch changed since jamal-chords (committed or not), plus a
//                  few that show the shared parts (home, library, a chord, a lesson, docs, search);
//         a file with one path per line ("" is home); or paths with commas: "/,library,docs/keys".
// TABS=6 pages at a time (default 6): every page at 320,390 takes about a minute.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { chrome } from "./chrome.mjs";
const [given, which = "-", widths = "320,360,390,430"] = process.argv.slice(2);
// the same address the preview prints: localhost may resolve to IPv6, where nothing listens
const base = given.replace("//localhost", "//127.0.0.1");
// the checkout you're in, even when its own tools/ are older
const repo = (() => { try { return execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim() + "/"; } catch { return new URL("..", import.meta.url).pathname; } })();
const all = () => fs.globSync("**/*.html", { cwd: repo + "build" }).map((f) => f.replace(/\.html$/, "").replace(/(^|\/)index$/, "")).sort();
const changed = () => {
	const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8" }).trim();
	const files = git("diff", "--name-only", git("merge-base", "jamal-chords", "HEAD")).split("\n").concat(git("ls-files", "--others", "--exclude-standard").split("\n")).filter(Boolean);
	const pages = files.map((f) => f.match(/^src\/content\/(.+)\.(md|json)$/)?.[1].replace(/(^|\/)index$/, "") ?? f.match(/^src\/routes\/(.*?)\/?\+page\.svelte$/)?.[1].replace(/\/?\[.*$/, ""));
	const known = new Set(all());
	return [...new Set(["", "library", "library/chords/Am", "ex/intro/001-make-a-sound", "docs", "search", ...pages.filter((p) => p != null)])].filter((p) => known.has(p));
};
const routes = !which || which === "-" ? all() : which === "changed" ? changed() : fs.statSync(which, { throwIfNoEntry: false })?.isFile() ? fs.readFileSync(which, "utf8").split("\n").filter((l, i, a) => i < a.length - 1 || l) : which.split(",").map((r) => r.replace(/^\//, ""));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// a server that isn't there would sweep Chrome's error pages and call them clean
try {
	await fetch(base, { signal: AbortSignal.timeout(5000) });
} catch (e) {
	console.error(`nothing answers at ${base}: is the preview running? (${e.cause?.code || e.message})`);
	process.exit(2);
}
const browser = await chrome();
const probe = `(() => {
  const W = innerWidth, out = [];
  if (!document.querySelector("#content")) return ["not the app: " + (document.title || location.href)];
  for (const el of [document.documentElement, document.body, document.querySelector("#content")]) if (el && el.scrollWidth > el.clientWidth + 1) out.push((el.id||el.tagName) + " scrolls " + el.scrollWidth);
  const scroller = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if ((o === "auto" || o === "scroll") && p.id !== "content") return true; } return false; };
  for (const e of document.querySelectorAll("body *")) { const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1) && !scroller(e) && getComputedStyle(e).position !== "fixed") { out.push(e.tagName.toLowerCase() + (e.getAttribute("name") ? "[name=" + e.getAttribute("name") + "]" : "") + " " + Math.round(r.left) + "→" + Math.round(r.right)); if (out.length > 6) break; } }
  const small = [...document.querySelectorAll("#content button, #content a, #content input")].filter(b => { const r = b.getBoundingClientRect(); return !b.closest("label") && !b.disabled && r.width && r.height < 24 && getComputedStyle(b).display !== "inline"; }).length;
  if (small) out.push(small + " tap targets under 24px");
  return out;
})()`;
const jobs = widths.split(",").map(Number).flatMap((w) => routes.map((r) => [w, r]));
const found = [];
const worker = async () => {
	const tab = await browser.tab();
	// a late Page.loadEventFired from a slow navigation must never resolve the *next*
	// one's wait early (it did: a stray old event made us probe the previous page and
	// blame its faults on this route, the real cause of the flaky tap-target/table
	// reports under load) — tag each navigation with its own generation
	let gen = 0, loaded = () => {};
	tab.on((d) => d.method === "Page.loadEventFired" && loaded());
	await tab.send("Page.enable");
	let width;
	// one attempt: navigate, wait for load, then probe. A result starting with "/" (its
	// own path) names the page a failure belongs to, so it's never read as another
	// route's: a real risk once several tabs each wait on the same kind of event.
	const attempt = async (w, r) => {
		const mine = ++gen;
		const load = new Promise((res) => {
			loaded = () => { if (gen === mine) res(); };
			setTimeout(res, 15000);
		});
		const nav = await tab.send("Page.navigate", { url: base + "/" + r });
		// ERR_ABORTED is the page before giving way, not a failure
		if (nav.result?.errorText && nav.result.errorText !== "net::ERR_ABORTED") return ["/" + r + " did not load: " + nav.result.errorText];
		await load;
		await sleep(700);
		return (await tab.send("Runtime.evaluate", { expression: probe, returnByValue: true })).result?.result?.value || ["/" + r + " gave no result"];
	};
	for (let job; (job = jobs.shift()); ) {
		const [w, r] = job;
		if (w !== width) await tab.send("Emulation.setDeviceMetricsOverride", { width: (width = w), height: 800, deviceScaleFactor: 1, mobile: true });
		let v = await attempt(w, r);
		// a page that didn't load, or came back as someone else entirely, gets one retry
		// before it's called a failure
		const broken = (x) => typeof x[0] === "string" && (x[0].startsWith("/" + r + " did not load") || x[0].startsWith("not the app"));
		if (broken(v)) v = await attempt(w, r);
		if (v.length) found.push([w, r, v]);
	}
};
const n = jobs.length;
await Promise.all(Array.from({ length: Math.min(Number(process.env.TABS) || 6, n) }, worker));
for (const [w, r, v] of found.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]))) console.log(w, "/" + r, "\n   " + v.join("\n   "));
console.log(found.length ? `${found.length} problems in ${n} page views` : `all clean, ${n} page views`);
await browser.close();
process.exit(found.length ? 1 : 0);
