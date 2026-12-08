// Drive headless chrome over CDP: open a page, run JS, optionally screenshot.
// Usage: node tools/check.mjs <url> "<async js body, return a value>" [screenshot.png]
// Env, all optional, applied in this order after the page loads (2.5 s):
//   SIZE=390x844   viewport (default 1000x1400; MOBILE=1 alone gives 390x844 and mobile emulation)
//   VIEWPORT=1     screenshot only the viewport, not the full page
//   TOUCH='[[x,y]]' tap with touch points
//   PRE='js'       run this first (say, focus a field or open a dialog)
//   KEYS='["q","Control+k","Meta+k","Alt+s","Escape"]' real key presses through Chrome's input
//                  pipeline: a plain letter types into a focused field or plays the piano;
//                  modifiers Control (or Ctrl), Meta (or Cmd), Alt, Shift.
//                  Accesskeys (Alt+letter) do NOT fire over CDP: test those by hand.
//   CDP_PORT=9xxx  fixed debugging port (default random)
// Exceptions and console errors print after the result.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";

const [url, expr, shot] = process.argv.slice(2);
const MOBILE = !!process.env.MOBILE;
const [W, H] = process.env.SIZE ? process.env.SIZE.split("x").map(Number) : MOBILE ? [390, 844] : [1000, 1400];
const bin = fs.globSync(os.homedir() + "/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell")[0];
const port = Number(process.env.CDP_PORT) || 9400 + Math.floor(Math.random() * 2000);
const chrome = spawn(bin, [`--remote-debugging-port=${port}`, `--user-data-dir=/tmp/cdp-${port}`, "--no-sandbox", "--autoplay-policy=no-user-gesture-required", `--window-size=${W},${H}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
try {
	let target;
	for (let i = 0; i < 50 && !target; i++) {
		await sleep(200);
		try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {}
	}
	ws = new WebSocket(target.webSocketDebuggerUrl);
	await new Promise((r) => (ws.onopen = r));
	let id = 0;
	const pending = new Map();
	const logs = [];
	ws.onmessage = (m) => {
		const d = JSON.parse(m.data);
		if (d.id && pending.has(d.id)) pending.get(d.id)(d), pending.delete(d.id);
		if (d.method === "Runtime.exceptionThrown") logs.push("EXC " + d.params.exceptionDetails.exception?.description);
		if (d.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(d.params.type)) logs.push(d.params.type + " " + d.params.args.map((a) => a.value ?? a.description).join(" "));
	};
	const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
	await send("Runtime.enable");
	await send("Page.enable");
	await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: MOBILE });
	await send("Page.navigate", { url });
	await sleep(2500);
	if (process.env.TOUCH) {
		await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
		const points = JSON.parse(process.env.TOUCH).map(([x, y], i) => ({ x, y, id: i }));
		await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points });
		await sleep(150);
		await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
		await sleep(200);
	}
	// KEYS='["q","Alt+s","Escape"]': real key presses, before the script runs
	if (process.env.PRE) await send("Runtime.evaluate", { expression: `(async () => { ${process.env.PRE} })()`, awaitPromise: true });
	for (const combo of JSON.parse(process.env.KEYS || "[]")) {
		const parts = combo.split("+");
		const key = parts.pop();
		const has = (...names) => names.some((n) => parts.includes(n));
		const modifiers = (has("Alt") ? 1 : 0) | (has("Control", "Ctrl") ? 2 : 0) | (has("Meta", "Cmd") ? 4 : 0) | (has("Shift") ? 8 : 0);
		const one = key.length === 1;
		const code = one ? (/[a-z]/i.test(key) ? "Key" + key.toUpperCase() : key === "," ? "Comma" : key === "." ? "Period" : "Digit" + key) : key;
		const vk = one ? key.toUpperCase().charCodeAt(0) : { Escape: 27 }[key];
		const base = { key, code, modifiers, windowsVirtualKeyCode: vk === 44 ? 188 : vk === 46 ? 190 : vk };
		await send("Input.dispatchKeyEvent", { type: modifiers & 7 ? "rawKeyDown" : "keyDown", ...base, text: one && !(modifiers & 7) ? key : undefined });
		await sleep(120);
		await send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
		await sleep(250);
	}
	const r = await send("Runtime.evaluate", { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true });
	console.log(JSON.stringify(r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description, null, 1));
	if (logs.length) console.log("console:", logs.join("\n"));
	if (shot) {
		const s = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: !process.env.VIEWPORT });
		fs.writeFileSync(shot, Buffer.from(s.result.data, "base64"));
	}
} finally {
	ws?.close();
	chrome.kill();
}
