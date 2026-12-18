// Walk the Learn path on a phone by touch alone: every step listed on /ex, in order, in one
// browser per size (progress carries, as for a person). It follows the lit keys with real CDP
// touches (several fingers for a chord), uses ‹ › when lit keys are off screen, drags a gated
// slider, does a studio step the way its tip says (loop, layer, a drum track, play, share),
// plays along with each band for a round, and answers ear quizzes by what they play.
//   [FINGERS=1] [DAY=+1] [LAG=150] [NET=slow3g] node tools/walk.mjs <url> [320,390 | 320x568,390] [only-steps-matching | changed] [shots-dir]
// changed: only the stages your branch touched since jamal-chords (committed or not): a lesson
//   file, an element its lessons use (src/lib/ui/<tag>.js), or everything for the keys, dock,
//   audio, music and routes. It says which and why; nothing touched, nothing walked.
// Each stage at each size is its own browser, JOBS=8 at a time (2 off your preview), progress
// carrying within a stage: both sizes in about 2 minutes on a preview.
// Sizes are a width or WxH (a bare width keeps its usual height). Phone-ish knobs, env:
//   FINGERS=1  never more than one finger down: a chord step says it can't, rather than cheating
//   DAY=+N     a night passes: every doneAt in localStorage ostinato:progress moves N days back, before the
//              first step that waits (data-due on /ex: due the day after another), or before the first step
//              when none does; for a step that waits, /ex is read before and after ("Tomorrow", then due)
//              (steps done in this browser look done N days ago: a "due the next day" step can be walked)
//   LAG=ms     every touch waits this long after the walker saw its cue (a person hearing the sound late)
//   NET=slow3g after the first page load, the network is slow 3G (400 ms, 400 kbit/s)
// One line per step and size: ok, or what got stuck. Exits 1 if any step isn't done.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { chrome } from "./chrome.mjs";

const [given, sizesArg, only = "", shots = ""] = process.argv.slice(2), sizes = sizesArg || "320,390";
const base = given.replace("//localhost", "//127.0.0.1").replace(/\/$/, "");
const t0 = Date.now();
// the checkout you're in, even when its own tools/ are older (as sweep.mjs)
const repo = (() => { try { return execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim() + "/"; } catch { return new URL("..", import.meta.url).pathname; } })();
const touched = () => {
	const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8" }).trim();
	const files = git("diff", "--name-only", git("merge-base", "jamal-chords", "HEAD")).split("\n").concat(git("ls-files", "--others", "--exclude-standard").split("\n")).filter(Boolean);
	const stages = fs.readdirSync(repo + "src/content/ex", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
	const text = Object.fromEntries(stages.map((s) => [s, fs.globSync("**/*", { cwd: `${repo}src/content/ex/${s}` }).map((f) => { try { return fs.readFileSync(`${repo}src/content/ex/${s}/${f}`, "utf8"); } catch { return ""; } }).join("\n")]));
	const why = new Map();
	const add = (s, f) => why.has(s) || why.set(s, f);
	for (const f of files) {
		let m;
		if ((m = f.match(/^src\/content\/ex\/([^/]+)\//)) && stages.includes(m[1])) add(m[1], f);
		else if (/^src\/(lib\/(piano|audio|music|band)\/|routes\/|lib\/(Shell\.svelte|register\.js|stages\.js|content\.js|store\/progress\.js|css\/piano-))/.test(f)) stages.forEach((s) => add(s, f));
		else if ((m = f.match(/^src\/lib\/ui\/([a-z-]+)\.js$/))) {
			// an element, or a part of one (jam-band-chords is jam-band's)
			for (let tag = m[1]; tag.includes("-"); tag = tag.replace(/-[^-]+$/, "")) {
				const used = stages.filter((s) => text[s].includes("<" + tag));
				if (used.length) { used.forEach((s) => add(s, f)); break; }
			}
		}
	}
	return why;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HEIGHT = { 320: 640, 390: 844 };
const FINGERS = process.env.FINGERS === "1", DAY = Math.abs(parseInt(process.env.DAY || "0", 10)) || 0, LAG = +process.env.LAG || 0, NET = process.env.NET === "slow3g";
// lit keys and whether a finger can reach them: [midi, x, y, on screen]
const LIT = (sel) => `[...document.querySelectorAll('piano-app ${sel}')].map((n) => {
	const r = (n.querySelector('piano-note-key') || n).getBoundingClientRect(), black = n.getAttribute('color') === 'black';
	return [+n.getAttribute('midi'), r.x + r.width / 2, r.y + r.height * (black ? 0.6 : 0.85), r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight];
})`;
let failed = 0;
const counts = { ok: 0, FAIL: 0 };

// the steps, in order, as /ex lists them
const html = await fetch(base + "/ex").then((r) => r.text(), (e) => (console.error(`nothing answers at ${base}: is the preview running? (${e.cause?.code || e.message})`), process.exit(2)));
const all = [...new Set([...(html.match(/<lesson-list[\s\S]*?<\/lesson-list>/)?.[0] || "").matchAll(/href="[^"]*?(\/ex\/[^"#?]+)"/g)].map((m) => m[1]))];
// steps that wait a day after another (data-due), where DAY lets the night pass
const waits = new Set([...html.matchAll(/href="[^"]*?(\/ex\/[^"#?]+)"\s+data-due=/g)].map((m) => m[1]));
let steps = all.filter((p) => only === "changed" || p.includes(only));
if (only === "changed") {
	const why = touched();
	steps = steps.filter((p) => why.has(p.split("/")[2]));
	if (!why.size) (console.log("changed: no /ex stage touched, nothing to walk"), process.exit(0));
	console.log("changed: " + [...why].map(([s, f]) => `${s} (${f})`).join(", "));
}
// one job per stage and size, longest stages first
const jobs = sizes.split(",").flatMap((w) => Object.values(Object.groupBy(steps, (p) => p.split("/")[2])).map((s) => [w, s])).sort((a, b) => b[1].length - a[1].length);
// GitHub Pages answers 429 to eight browsers at once: two for a site that isn't your preview
const JOBS = +process.env.JOBS || (/\/\/(127\.0\.0\.1|localhost)[:/]/.test(base + "/") ? 8 : 2);
await Promise.all(Array.from({ length: Math.min(JOBS, jobs.length) }, async () => {
	for (let j; (j = jobs.shift()); ) {
		const lines = await walk(...j);
		console.log(lines.join("\n"));
	}
}));
console.log(`walk: ${counts.ok} ok, ${counts.FAIL} FAIL in ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(failed ? 1 : 0);

async function walk(size, steps) {
	const out = [];
	const [w, hGiven] = String(size).split("x").map(Number);
	const h = hGiven || HEIGHT[w] || Math.round(w * 2);
	let cant = 0, netOn = false, dayDone = false;
	const browser = await chrome(["--autoplay-policy=no-user-gesture-required", `--window-size=${w},${h}`]);
	const { send } = await browser.tab();
	await send("Runtime.enable");
	await send("Page.enable");
	await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: true });
	await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
	const ev = async (e) => (await send("Runtime.evaluate", { expression: `(async () => { ${e} })()`, awaitPromise: true, returnByValue: true })).result?.result?.value;
	const down = async (pts) => {
		if (FINGERS && pts.length > 1) return void cant++;
		if (LAG) await sleep(LAG);
		return send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
	};
	const up = () => send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
	const touch = async (pts, hold = 250) => {
		if (FINGERS && pts.length > 1) return void cant++;
		await down(pts);
		await sleep(hold);
		await up();
		await sleep(200);
	};
	const tap = async (sel) => {
		const c = await ev(`const e = ${sel}; if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null`);
		if (c) await touch([c], 80);
		return !!c;
	};
	const shot = async (name) => {
		if (!shots) return;
		fs.mkdirSync(shots, { recursive: true });
		const s = await send("Page.captureScreenshot", { format: "png" });
		fs.writeFileSync(`${shots}/${w}-${name}.png`, Buffer.from(s.result.data, "base64"));
	};
	// keys by midi, by touch: ‹ › until they're all on screen, then all at once
	const press = async (midi, hold = 500) => {
		for (let i = 0; i < 8; i++) {
			const ks = await ev(`return ${LIT("piano-note")}.filter((k) => ${JSON.stringify(midi)}.includes(k[0]))`);
			if (ks.every((k) => k[3])) return touch(ks.map((k) => k.slice(1, 3)), hold);
			await tap(`document.querySelector('piano-app [name=${ks.some((k) => !k[3] && k[1] < 0) ? "down" : "up"}]')`);
			await sleep(500);
		}
	};
	// a studio quest, done the way its tip says, by touch on the tools
	const studio = async (wants, notes) => {
		const loop = "document.querySelector('scratch-loop [name=loop]')";
		const pad = (name) => `document.querySelector('#content sketch-pad [name="${name}"]')`;
		const want = (a) => wants.includes(a);
		if (want("loop")) {
			// your last phrase is what loops: play the line again (the step before's quest), then ↻
			if (!(await ev(`return !!document.querySelector("scratch-loop[playing]")`))) {
				for (const n of [45, 45, 40, 40]) await press([n], 300); // the line, low, as the tip says
				await sleep(900);
			}
			await tap(loop);
		} else if (want("layer")) {
			// ↻ again opens its popover: Record a layer, then A minor and E minor over one pass
			if (!(await ev(`return !!document.querySelector("scratch-loop[playing]")`))) (await tap(loop), await sleep(400));
			if (!(await ev(`return document.querySelector("scratch-loop [name=record]")?.checkVisibility()`))) await tap(loop);
			await sleep(300);
			const rec = await tap("document.querySelector('scratch-loop [name=record]')");
			await sleep(300);
			// any octave counts: each note of the chord on a key that's on screen
			for (const chord of [[9, 0, 4], [4, 7, 11]]) {
				const on = (await ev(`return ${LIT("piano-note")}`)).filter((k) => k[3]);
				await touch(chord.map((pc) => on.find((k) => k[0] % 12 === pc)).filter(Boolean).map((k) => k.slice(1, 3)), 700);
			}
			await sleep(3500);
		} else if (want("track")) {
			// the track button, Add a track, Drums as its sound, a kick and a snare in the roll
			await tap(pad("track"));
			await sleep(300);
			await tap(pad("add-track"));
			await sleep(400);
			await ev(`const s = document.querySelector("#content sketch-pad select[name=sound]"); s.value = "drums"; s.dispatchEvent(new Event("change", { bubbles: true }))`);
			await sleep(300);
			if (await ev(`return !!document.querySelector(":popover-open")`)) await ev(`document.querySelector(":popover-open").hidePopover()`);
			if ((await ev(`return document.querySelector("#content sketch-pad").$roll.getAttribute("rows")`)) !== "drums") return void notes.push("no drum track");
			const cells = await ev(`const r = document.querySelector("#content sketch-pad").$roll.getBoundingClientRect(); return [[r.x + r.width * 0.3, r.y + r.height * 0.5], [r.x + r.width * 0.6, r.y + r.height * 0.3]]`);
			for (const c of cells) await touch([c], 80);
		} else if (want("play")) {
			await tap(pad("play"));
			await sleep(2500);
			await tap(pad("play"));
		} else if (want("share")) {
			await tap(pad("share-menu"));
			await sleep(300);
			await tap(pad("share-link")) || (await tap(pad("share")));
		}
		await sleep(800);
	};
	const go = async (path) => {
		await send("Page.navigate", { url: base + path });
		await sleep(2500);
		if (DAY && !dayDone && (!steps.some((p) => waits.has(p)) || waits.has(path))) {
			dayDone = true;
			await ev(`const p = JSON.parse(localStorage.getItem('ostinato:progress') || 'null'); if (p?.steps) { for (const s of Object.values(p.steps)) if (s.doneAt) s.doneAt = new Date(new Date(s.doneAt).getTime() - ${DAY} * 864e5).toISOString(); localStorage.setItem('ostinato:progress', JSON.stringify(p)); }`);
			await send("Page.reload");
			await sleep(2500);
		}
		if (NET && !netOn) {
			netOn = true;
			await send("Network.enable");
			await send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: 51200, uploadThroughput: 51200 });
		}
	};

	for (const path of steps) {
		const slug = path.replace(/^\/ex\//, "").replace(/\//g, "-");
		const notes = [];
		cant = 0;
		// a step that waits: what /ex says of it before the night and after
		const later = async () => (await send("Page.navigate", { url: base + "/ex" }), await sleep(2500), ev(`return document.querySelector('lesson-list a[href$="${path}"]')?.getAttribute('data-later') || "due"`));
		const before = DAY && !dayDone && waits.has(path) ? await later() : null;
		await go(path);
		if (before) {
			const after = await later();
			notes.push(`/ex: ${before} → ${after}`);
			if (before === "due" || after !== "due") notes.push("can't: the night didn't make it due");
			await send("Page.navigate", { url: base + path });
			await sleep(2500);
		}
		await shot(`${slug}-0`);
		if (await ev(`return !!document.querySelector('#content quest-list, #content jam-band, #content beat-tap, #content ear-quiz') && document.querySelector('piano-app').hasAttribute('folded')`)) {
			notes.push("keys folded");
			await tap(`document.querySelector('piano-app [name=fold]')`);
			await sleep(600);
		}

		// quests: follow the lit keys of the first list not done
		let same = 0, last = "";
		for (let guard = 0; guard < 60; guard++) {
			const s = await ev(`const l = [...document.querySelectorAll('#content quest-list')].find((l) => !l.complete); const q = l?.current;
				const t = q?.tokens?.[l._state[q.id]?.index || 0];
				return q && { id: q.id, type: q.type, do: q.do, param: q.param, max: q.max, shown: !!l._shown, next: t?.value, lit: ${LIT("piano-note[quest-hint]")} }`);
			if (!s) break;
			if (s.shown) { await sleep(300); continue; }
			const key = s.id + JSON.stringify(s.lit.map((k) => k[0]));
			same = key === last ? same + 1 : 0;
			last = key;
			if (same > 3) { notes.push(`stuck on ${s.id}`); await shot(`${slug}-stuck`); break; }
			if (s.type === "studio") {
				if (same) await sleep(1500); // give what we did time to land
				if (same < 2) await studio(s.do || [], notes);
				continue;
			}
			if (s.param && same === 0) {
				// a quest waiting on a knob: drag its slider to the end it asks for
				const r = await ev(`const i = document.querySelector('device-panel input[type=range]'); if (!i) return null; i.scrollIntoView({ block: 'center' }); const b = i.getBoundingClientRect(); return [b.x, b.y + b.height / 2, b.width]`);
				if (!r) { notes.push(`no slider for ${s.id}`); break; }
				const [x, y, width] = r, from = x + width / 2, to = s.max != null ? x - 20 : x + width + 20;
				await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from, y, id: 0 }] });
				for (let k = 1; k <= 10; k++) (await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from + ((to - from) * k) / 10, y, id: 0 }] }), await sleep(30));
				await up();
				await sleep(300);
			}
			if (s.type === "pressAnyNote") {
				const k = await ev(`const n = ${LIT("piano-note[color=white]")}.find((k) => k[3]); return n`);
				if (!k) { notes.push("no key on screen"); break; }
				await touch([k.slice(1, 3)]);
			} else if (!s.lit.length) { notes.push(`nothing lit for ${s.id}`); break; }
			else if (s.type === "chord" && s.lit.some((k) => !k[3]) || !s.lit.some((k) => k[3])) {
				// off screen: the keys frame the lit ones themselves (a smooth scroll, slow on a busy machine): wait till they stand still, then the arrows, toward the lit keys
				let now = s.lit;
				for (let i = 0, was = ""; i < 20 && JSON.stringify(now) !== was; i++) (was = JSON.stringify(now), await sleep(150), (now = await ev(`return ${LIT("piano-note[quest-hint]")}`)));
				if (now.length && (s.type !== "chord" ? now.some((k) => k[3]) : now.every((k) => k[3]))) continue;
				const left = now.some((k) => !k[3] && k[1] < 0);
				await tap(`document.querySelector('piano-app [name=${left ? "down" : "up"}]')`);
				notes.push(left ? "‹" : "›");
				await sleep(500);
				continue;
			} else if (s.type === "chord") await touch(s.lit.map((k) => k.slice(1, 3)), 600);
			else {
				// a sequence lights what's left: the next one is its next note, by key or by name; a single note the one lit
				const [, letter, acc] = /^([A-G])(#|B)?$/.exec(String(s.next).toUpperCase()) || [];
				const pc = letter && ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[letter] + (acc === "#" ? 1 : acc ? 11 : 0)) % 12;
				const is = (m) => (typeof s.next === "number" ? m === s.next : pc == null || m % 12 === pc);
				const k = s.lit.filter((k) => k[3] && is(k[0])).sort((a, b) => a[0] - b[0])[0];
				if (!k) {
					const left = s.lit.some((k) => is(k[0]) && k[1] < 0);
					await tap(`document.querySelector('piano-app [name=${left ? "down" : "up"}]')`);
					notes.push(left ? "‹" : "›");
					await sleep(500);
					continue;
				}
				await touch([k.slice(1, 3)], 200);
				await sleep(150);
				continue;
			}
			await sleep(1000);
		}

		// bands: play one round, pressing each chord as it lights (a hand lifts, looks, presses), then stop
		const bands = await ev(`return document.querySelectorAll('#content jam-band').length`);
		for (let b = 0; b < bands; b++) {
			const band = `document.querySelectorAll('#content jam-band')[${b}]`;
			// a band of chords asks for the chord; a riff for its parts you play, the bass a part too
			const want = (await ev(`return !!${band}.riff`)) ? 'piano-note[jam-hint="now"], piano-note[jam-hint="bass"]' : 'piano-note[jam-hint="now"]';
			await sleep(500); // a list may end on music (then=): the band takes over from it
			await tap(`${band}.querySelector('[name=play]')`);
			// in bars since the band's first downbeat; stop just before the round after it ends
			const at = `const j = ${band}; return j.startPerf == null ? -1 : (performance.now() - j.startPerf) / (60000 / j.bpm * j.beats) - j._chords.length - 0.15`;
			let lit = "", held = false, changes = 0, off = 0, shotDone = false;
			for (let t0 = Date.now(), pos; Date.now() - t0 < 120000 && (pos = await ev(at)) < 0; ) {
				
				const ks = await ev(`return ${LIT(want)}`);
				// a new chord, or the same one in a new bar: press again
				const sig = ks.length && Math.floor(pos + 0.15) + ":" + ks.map((k) => k[0]).join(",");
				if (sig && sig !== lit) {
					if (held) (await up(), (held = false));
					lit = sig;
					changes++;
					// the keys move to a new chord once no finger is on them: wait till they stand still on screen
					let now = ks;
					for (let i = 0, was = ""; i < 12 && (now.some((k) => !k[3]) || JSON.stringify(now) !== was); i++) (was = JSON.stringify(now), await sleep(50), (now = await ev(`return ${LIT(want)}`)));
					if (now.some((k) => !k[3])) off++;
					const on = now.filter((k) => k[3]).slice(0, 5);
					if (on.length) (await down(on.map((k) => k.slice(1, 3))), (held = true));
					if (!shotDone && changes === 3) (await shot(`${slug}-band${b}`), (shotDone = true));
				}
				await sleep(30);
			}
			if (held) await up();
			await tap(`${band}.querySelector('[name=play]')`);
			await sleep(800);
			const r = await ev(`const j = ${band}; return { ...j.result, said: j.querySelector('jam-feedback')?.innerText }`);
			if (off) notes.push(`band ${b + 1}: ${off} of ${changes} chords lit off screen`);
			if (!r?.passed) notes.push(`band ${b + 1}: ${r?.full} of ${r?.bars} bars full, "${r?.said}"`);
		}

		// a tune to copy (<beat-tap notes>): as a person would, one finger. Its start must fit above the keys
		// without a scroll; Watch, then Your turn, touching the key it lights (else the pad) on each beat that
		// plays and nothing in the rest; with move, first a beat touched to put the rest there
		const tunes = await ev(`return document.querySelectorAll('#content beat-tap[notes]').length`);
		for (let b = 0; b < tunes; b++) {
			const bt = `document.querySelectorAll('#content beat-tap[notes]')[${b}]`;
			if (b === 0) {
				const fit = await ev(`const e = ${bt}, d = document.querySelector('piano-app:not([folded])'); const lim = d ? d.getBoundingClientRect().top : innerHeight;
					return [...e.querySelectorAll('[name=go], tune-beats')].every((x) => { const r = x.getBoundingClientRect(); return r.top >= 0 && r.bottom <= lim; })`);
				if (!fit) notes.push(`tune ${b + 1}: can't start without a scroll`);
			}
			const go = `${bt}.querySelector('[name=go]')`;
			const idle = `return !${bt}.playing`;
			const until = async (js, ms = 20000) => { for (let t0 = Date.now(); Date.now() - t0 < ms; await sleep(60)) if (await ev(js)) return true; return false; };
			const turn = async (name) => {
				await tap(go); // Watch
				await sleep(2600);
				await shot(`${slug}-${name}-watch`);
				await until(`return !${bt}.playing && ${bt}.getAttribute('phase') === 'turn'`);
				await tap(go); // Your turn
				const plan = await ev(`return ${bt}.plan`);
				for (let i = 0; i < plan.length; i++) {
					if (!plan[i]) continue;
					const wait = `const e = ${bt}; return e.playing ? (${i} - e.beatAt(performance.now())) * 60000 / e.bpm : null`;
					for (let w; (w = await ev(wait)) != null && w > 30; ) {
						if (i === 1 && w < 500 && w > 300) await shot(`${slug}-${name}-turn`);
						await sleep(Math.min(w - 20, 200));
					}
					const at = await ev(`const k = document.querySelector('piano-note[tune-hint] piano-note-key') || ${bt}.querySelector('[name=pad]'); const r = k.getBoundingClientRect(); return r.top < innerHeight && r.width ? [r.x + r.width / 2, r.y + r.height * 0.75] : null`);
					if (at) (await down([at]), await sleep(60), await up());
				}
				await until(`return ${bt}.getAttribute('phase') === 'heard' || (!${bt}.playing && ${bt}.getAttribute('phase') !== 'watch')`);
				await sleep(500);
				await shot(`${slug}-${name}-heard`);
				await until(idle);
				return ev(`const e = ${bt}; return { passed: !!e.querySelector('tune-beats > [state]') && ![...e.querySelectorAll('tune-beats > [state]')].some((c) => /filled|missed/.test(c.getAttribute('state'))), said: e.querySelector('beat-say span')?.innerText }`);
			};
			let r = await turn("copy");
			if (await ev(`return ${bt}.hasAttribute('move')`)) {
				// the rest to the beat before it (or after, on beat 1)
				const to = await ev(`const r = ${bt}.rests[0]; return r == null ? 2 : r > 0 ? r - 1 : r + 1`);
				await tap(`${bt}.querySelectorAll('tune-beats > button')[${to}]`);
				await until(idle);
				r = await turn("moved");
				if (await ev(`return ${bt}.hasAttribute('keep')`)) {
					await until(`return !!${bt}.querySelector('beat-saved[state]')`, 5000);
					const saved = await ev(`return ${bt}.querySelector('beat-saved')?.getAttribute('state')`);
					if (saved !== "saved") notes.push(`tune ${b + 1}: not saved (${saved})`);
				}
			}
			if (!r?.passed) notes.push(`beat-tap tune ${b + 1}: "${r?.said}"`);
		}

		// keep time: play, then touch the pad on each beat it marks, until it stops by itself
		const taps = await ev(`return document.querySelectorAll('#content beat-tap:not([notes])').length`);
		for (let b = 0; b < taps; b++) {
			const bt = `document.querySelectorAll('#content beat-tap:not([notes])')[${b}]`;
			await tap(`${bt}.querySelector('[name=play]')`);
			const pad = await ev(`const r = ${bt}.querySelector('[name=pad]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]`);
			// ms until the next beat it wants, as heard; null once it's done
			const next = `const e = ${bt}; if (!e.playing) return null; const p = e.beatAt(performance.now()); let n = Math.max(0, Math.ceil(p - 0.2));
				while (!e.targets.includes(((n % e.beats) + e.beats) % e.beats)) n++; return (n - p) * 60000 / e.bpm`;
			for (let t0 = Date.now(), w; Date.now() - t0 < 60000 && (w = await ev(next)) != null; ) {
				if (w > 60) { await sleep(w - 40); continue; }
				await sleep(Math.max(0, w - 8));
				await down([pad]);
				await sleep(40);
				await up();
				await sleep(150);
			}
			await sleep(400);
			await shot(`${slug}-tap${b}`);
			const r = await ev(`const e = ${bt}; return { ...e.result, said: e.querySelector('beat-say')?.innerText }`);
			if (!r?.passed) notes.push(`beat-tap ${b + 1}: ${r?.full} taps of ${r?.bars} bars, "${r?.said}"`);
			else notes.push(`tap: ${r.verdict}`);
		}

		// ear quizzes: a perfect ear, reading what it plays
		const quizzes = await ev(`return document.querySelectorAll('#content ear-quiz').length`);
		for (let i = 0; i < quizzes; i++) {
			const quiz = `document.querySelectorAll('#content ear-quiz')[${i}]`;
			const rounds = await ev(`return ${quiz}.rounds`);
			for (let n = 0; n < rounds; n++) {
				await tap(`${quiz}.querySelector('[name=listen]')`);
				await sleep(400);
				if (!(await tap(`${quiz}.querySelector('[name=answer][value="' + ${quiz}.current?.kind + '"]')`))) { notes.push(`quiz round ${n + 1}: no answer`); break; }
				await sleep(400);
			}
		}

		await sleep(400);
		const done = await ev(`return !!JSON.parse(localStorage.getItem('ostinato:progress') || '{}').steps?.[${JSON.stringify(path.replace(/^\//, ""))}]?.doneAt`);
		await shot(`${slug}-1`);
		if (cant) notes.push(`can't: needs more than one finger (${cant}x)`);
		const bad = notes.some((n) => /can't|stuck|nothing|no |bars full|beat-tap/.test(n));
		const ok = done && !bad;
		if (!ok) failed++;
		const said = ok ? "ok" : "FAIL";
		counts[said]++;
		out.push(`${size} ${said.padEnd(4)} ${path}${notes.length ? "  " + notes.join("; ") : ""}`);
	}
	await browser.close();
	return out;
}
