// Is my branch done? The checklist in one go, one report block at the end, about 30 s:
//   node tools/done.mjs <topic>        in /home/osk/piano/ostinato-<topic>: ava, build, preview, then the
//                                      pages the branch changed (sweep.mjs's `changed` list) at 320 and 390:
//                                      sideways overflow and small taps (sweep.mjs), px from the header to
//                                      the content, layout shift over 2 s, and a 390 shot of each into
//                                      /home/osk/piano/shots/<topic>/done-*.png. When the branch touches
//                                      lessons, the keys and dock, quests, bands or playing: walk.mjs
//                                      changed at 390 too (about a minute more).
//   node tools/done.mjs <topic> live   after deploy.mjs: the live commit (version.txt), whether it has
//                                      <topic>, and the same px/shift on the live site beside the preview's
// The full sweep and full walk are not here: tools/nightly.mjs runs them on jamal-chords.
// Exits 1 if anything fails.
import fs from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { chrome } from "./chrome.mjs";

const MAIN = process.env.OSTINATO_MAIN || "/home/osk/piano/sctlib-piano", LIVE = "https://oskbot.github.io/ostinato";
const tools = new URL(".", import.meta.url).pathname, t0 = Date.now();
const [topic, mode] = process.argv.slice(2);
if (!/^[a-z0-9][a-z0-9-]*$/.test(topic || "")) (console.log("usage: node tools/done.mjs <topic> [live]"), process.exit(1));
const dir = `/home/osk/piano/ostinato-${topic}`, shots = `/home/osk/piano/shots/${topic}`, saved = `${shots}/done.json`;
if (!fs.existsSync(dir)) (console.log(`no ${dir}`), process.exit(1));
fs.mkdirSync(shots, { recursive: true });
const lines = [];
let bad = 0;
const line = (ok, what, more = "") => (ok || bad++, lines.push(`${ok ? "ok  " : "FAIL"} ${what}${more ? "  " + more : ""}`));
const run = (cmd, args) => spawnSync(cmd, args, { cwd: dir, encoding: "utf8", maxBuffer: 1 << 26 });
const tail = (r, n = 1) => (r.stdout + r.stderr).trim().split("\n").slice(-n).join(" / ");
const git = (...a) => execFileSync("git", a, { cwd: dir, encoding: "utf8" }).trim();
const files = () => git("diff", "--name-only", git("merge-base", "jamal-chords", "HEAD")).split("\n").concat(git("ls-files", "--others", "--exclude-standard").split("\n")).filter(Boolean);

// the pages sweep.mjs calls changed (the same rule, so the two agree)
const pages = () => {
	const known = new Set(fs.globSync("**/*.html", { cwd: dir + "/build" }).map((f) => f.replace(/\.html$/, "").replace(/(^|\/)index$/, "")));
	const p = files().map((f) => f.match(/^src\/content\/(.+)\.(md|json)$/)?.[1].replace(/(^|\/)index$/, "") ?? f.match(/^src\/routes\/(.*?)\/?\+page\.svelte$/)?.[1].replace(/\/?\[.*$/, ""));
	return [...new Set(["", "library", "library/chords/Am", "ex/intro/001-make-a-sound", "docs", "search", ...p.filter((x) => x != null)])].filter((x) => known.has(x));
};

// header to content: the shell's header (else the top bar) to the highest box below it; layout shift over 2 s.
// One tab per page and size, six at a time.
const measure = async (base, routes, shoot) => {
	const browser = await chrome(), out = {};
	const jobs = [320, 390].flatMap((w) => routes.map((r) => [w, r]));
	await Promise.all(Array.from({ length: Math.min(6, jobs.length) }, async () => {
		const tab = await browser.tab();
		for (let j; (j = jobs.shift()); ) {
			const [w, r] = j;
			await tab.send("Emulation.setDeviceMetricsOverride", { width: w, height: w === 320 ? 640 : 844, deviceScaleFactor: 1, mobile: true });
			await tab.send("Page.navigate", { url: `${base}/${r}` });
			await new Promise((res) => setTimeout(res, 700));
			const v = (await tab.send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression: `new Promise((done) => {
				let cls = 0;
				new PerformanceObserver((l) => l.getEntries().forEach((e) => e.hadRecentInput || (cls += e.value))).observe({ type: "layout-shift", buffered: true });
				setTimeout(() => {
					const head = document.querySelector("#content header[data-slot=head]") || document.querySelector("header");
					// where the eye goes next: the highest box below the header, whatever its place in the DOM
					const hb = head?.getBoundingClientRect().bottom;
					const tops = head ? [...document.querySelectorAll("#content *")].filter((e) => !head.contains(e) && !e.contains(head)).map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0 && r.width > 0 && r.top >= hb - 1).map((r) => r.top) : [];
					const top = tops.length ? Math.min(...tops) : null;
					done({ gap: top == null ? null : Math.round(top - hb), top: top == null ? null : Math.round(top), cls: +cls.toFixed(3) });
				}, 2000);
			})` })).result?.result?.value;
			out[`${w} /${r}`] = v;
			if (shoot && w === 390) fs.writeFileSync(`${shots}/done-390-${r.replace(/\//g, "-") || "home"}.png`, Buffer.from((await tab.send("Page.captureScreenshot", { format: "png" })).result.data, "base64"));
		}
	}));
	await browser.close();
	return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
};
const fmt = (v) => (v ? `${v.gap ?? "?"}px gap, content at ${v.top ?? "?"}, shift ${v.cls}` : "no reading");

if (mode === "live") {
	const sha = (await fetch(`${LIVE}/version.txt?${Date.now()}`, { cache: "no-store" }).then((r) => r.text(), () => "")).trim();
	const has = sha && !spawnSync("git", ["merge-base", "--is-ancestor", topic, sha], { cwd: MAIN }).status;
	line(has, `live ${sha || "?"}`, has ? `has ${topic}` : `doesn't have ${topic} (yet)`);
	const before = fs.existsSync(saved) ? JSON.parse(fs.readFileSync(saved, "utf8")) : {};
	const live = await measure(LIVE, [...new Set(Object.keys(before).map((k) => k.split(" /")[1]))], false);
	for (const [k, v] of Object.entries(live)) line(v && v.cls < 0.1 && (!before[k] || v.gap === before[k].gap), k, `live ${fmt(v)}  |  preview ${fmt(before[k])}`);
	if (!Object.keys(before).length) lines.push(`(no preview readings: run node tools/done.mjs ${topic} first)`);
} else {
	const ava = run("npx", ["ava"]);
	line(!ava.status, "ava", (ava.stdout + ava.stderr).match(/\d+ tests? (passed|failed)/g)?.join(", ") || tail(ava));
	const build = run("npx", ["vite", "build"]);
	line(!build.status && fs.existsSync(`${dir}/build/ex.html`), "build");
	const url = run("node", [`${tools}preview.mjs`]).stdout.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
	if (!url) line(false, "preview", "didn't start");
	else {
		const routes = pages();
		const sweep = run("node", [`${tools}sweep.mjs`, url, routes.join(",") || "/", "320,390"]);
		line(!sweep.status, `sweep, ${routes.length} changed pages at 320,390`, sweep.status ? (sweep.stdout.trim().split("\n").slice(0, 12).join("\n     ")) : tail(sweep));
		const readings = await measure(url, routes, true);
		fs.writeFileSync(saved, JSON.stringify(readings, null, 1));
		for (const [k, v] of Object.entries(readings)) line(v && v.cls < 0.1, k, fmt(v));
		lines.push(`shots: ${shots}/done-390-*.png`);
		// playing things: lessons, the keys and dock, quests, bands, audio
		const plays = files().filter((f) => /^src\/(content\/ex\/|lib\/(piano|audio|band|music)\/|lib\/ui\/(quest-|jam-|beat-tap|ear-quiz|scratch-loop|sketch-pad|band-intro))/.test(f));
		if (plays.length) {
			const walk = run("node", [`${tools}walk.mjs`, url, "390", "changed", shots]);
			line(!walk.status, "walk changed at 390", walk.status ? walk.stdout.split("\n").filter((l) => / FAIL |^changed/.test(l)).join("\n     ") : tail(walk));
		} else lines.push("walk: nothing that plays changed, not walked");
		run("node", [`${tools}preview.mjs`, "stop"]);
	}
	lines.push(`after deploy.mjs: node tools/done.mjs ${topic} live`);
}
console.log(`done.mjs ${topic}${mode ? " " + mode : ""}: ${bad ? bad + " FAIL" : "all ok"} in ${Math.round((Date.now() - t0) / 1000)} s\n` + lines.join("\n"));
process.exit(bad ? 1 : 0);
