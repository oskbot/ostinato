// Input-to-sound latency: play real notes (key presses or touch taps through Chrome's input
// pipeline) under CPU throttling, and time each from its input event to the
// AudioScheduledSourceNode.start() of the note it plays (the keys' own channel; a band or loop
// playing along doesn't count). Also long tasks while playing, and the audio thread's load.
// Usage: node tools/lag.mjs <base url> [page …]   pages default to / /ex/intro/001-make-a-sound /tools/sketchpad
// Env: N=200 presses, GAP=120 ms between them, CHORD=1 keys pressed at once, RATE=4 CPU slowdown,
//      INPUT=key|tap, LAST=50 (stats over the last presses), PRE='js' or a .js file run first
//      (start a band, or seed a big scratch and reload: it waits 3 s after).
// One line per page: p50/p95/max ms over the last notes, how many sounded, long tasks, audio load.
// The bar: on home at RATE=4 after 200 presses, p95 ≤ 20 ms for keys, taps and CHORD=3, no long tasks.
import fs from "node:fs";
import { chrome } from "./chrome.mjs";

const [base = "https://oskbot.github.io/ostinato", ...given] = process.argv.slice(2);
const pages = given.length ? given : ["/", "/ex/intro/001-make-a-sound", "/tools/sketchpad"];
const env = (k, d) => +(process.env[k] || d);
const N = env("N", 200), GAP = env("GAP", 120), RATE = env("RATE", 4), LAST = env("LAST", 50), CHORD = env("CHORD", 1);
const INPUT = process.env.INPUT || "key";
const PRE = process.env.PRE && /\.m?js$/.test(process.env.PRE) ? fs.readFileSync(process.env.PRE, "utf8") : process.env.PRE;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// in the page: each input's timeStamp waits in line; the next note the keys' channel starts takes the oldest
const PRELUDE = `(() => {
	const lag = (window.__lag = { inputs: [], got: [], long: [], on: false, sent: 0 });
	for (const t of ["keydown", "pointerdown"]) addEventListener(t, (e) => lag.on && !e.repeat && lag.inputs.push(e.timeStamp), true);
	let mine = false;
	customElements.whenDefined("piano-audio").then((P) => {
		const noteOn = P.prototype.noteOn;
		P.prototype.noteOn = function (c, ...a) {
			mine = !c && lag.inputs.length > 0;
			try { return noteOn.call(this, c, ...a); } finally { mine = false; }
		};
	});
	const proto = AudioScheduledSourceNode.prototype, start = proto.start;
	proto.start = function (...a) {
		if (mine) mine = false, lag.got.push(performance.now() - lag.inputs.shift() + Math.max(0, ((a[0] || 0) - this.context.currentTime) * 1000));
		return start.apply(this, a);
	};
	new PerformanceObserver((l) => { if (lag.on) for (const e of l.getEntries()) lag.long.push(e.duration); }).observe({ type: "longtask" });
})();`;

const keys = "qwertyuiop"; // en-us: C D E F G A B C D E
const browser = await chrome(["--autoplay-policy=no-user-gesture-required", "--window-size=390,844"]);
try {
	for (const page of pages) {
		const { send, on, close } = await browser.tab();
		const val = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;
		const ctxs = [], load = [];
		on((d) => d.method === "WebAudio.contextCreated" && d.params.context.contextType === "realtime" && ctxs.push(d.params.context.contextId));
		await send("Page.enable");
		await send("WebAudio.enable");
		await send("Page.addScriptToEvaluateOnNewDocument", { source: PRELUDE });
		await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: INPUT === "tap" });
		if (INPUT === "tap") await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 10 });
		await send("Page.navigate", { url: base.replace(/\/$/, "") + page });
		await sleep(3000);
		if (PRE) await val(`(async () => { ${PRE} })()`), await sleep(3000);
		await send("Emulation.setCPUThrottlingRate", { rate: RATE });
		// the white keys on screen, for taps
		const spots = INPUT === "tap" ? await val(`[...document.querySelectorAll("piano-layout piano-note")].map((n) => n.getBoundingClientRect()).filter((r) => r.width > 20 && r.bottom > 0 && r.top < innerHeight && r.x >= 0 && r.right <= innerWidth).map((r) => [r.x + r.width / 2, r.bottom - 15])`) : [];
		if (INPUT === "tap" && !spots?.length) { console.log(page, "no keys to tap"); close(); continue; }
		const t0 = Date.now();
		for (let i = 0; i < N; i++) {
			if (i === 1) await val("__lag.on = true");
			if (i >= 1) await val(`__lag.inputs.length = 0, __lag.sent += ${CHORD}`); // a press that never sounded doesn't shift the rest
			const which = Array.from({ length: CHORD }, (_, j) => i + 2 * j); // a chord: every other key
			if (INPUT === "tap") {
				const touchPoints = which.map((k, id) => ({ x: spots[k % spots.length][0], y: spots[k % spots.length][1], id }));
				await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints });
				await sleep(GAP / 2);
				await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
			} else {
				const evs = which.map((k) => keys[k % keys.length]).map((key) => ({ key, code: "Key" + key.toUpperCase(), windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) }));
				for (const ev of evs) await send("Input.dispatchKeyEvent", { type: "keyDown", ...ev, text: ev.key });
				await sleep(GAP / 2);
				for (const ev of evs) await send("Input.dispatchKeyEvent", { type: "keyUp", ...ev });
			}
			await sleep(GAP / 2);
			if (i % 10 === 0) for (const contextId of ctxs) load.push((await send("WebAudio.getRealtimeData", { contextId })).result?.realtimeData?.renderCapacity);
		}
		await sleep(500);
		const r = await val("__lag.on = false, { got: __lag.got, long: __lag.long, sent: __lag.sent }");
		const last = r.got.slice(-LAST * CHORD).sort((a, b) => a - b);
		const q = (p) => Math.round(last[Math.min(last.length - 1, Math.floor(p * last.length))] ?? NaN);
		const long = r.long.length ? `${r.long.length}, longest ${Math.round(Math.max(...r.long))} ms` : "0";
		const audio = Math.round(100 * Math.max(0, ...load.filter(Number.isFinite)));
		console.log(`${page} ${INPUT}${CHORD > 1 ? " chord " + CHORD : ""} x${RATE}: p50 ${q(0.5)} p95 ${q(0.95)} max ${q(1)} ms (last ${last.length}); sounded ${r.got.length}/${r.sent}; long tasks ${long}; audio load max ${audio}%; ${Math.round((Date.now() - t0) / 1000)} s`);
		await send("Emulation.setCPUThrottlingRate", { rate: 1 });
		close();
	}
} finally {
	await browser.close();
	process.exit();
}
