// Drive headless chrome over CDP: open a page, run JS, optionally screenshot.
// Usage: node tools/check.mjs <url> "<async js body, return a value>" [screenshot.png]
//    or: node tools/check.mjs <url> body.js [screenshot.png]   (the body read from a file)
// Env, all optional, applied in this order after the page loads (2.5 s):
//   SIZE=390x844   viewport (default 1000x1400; MOBILE=1 alone gives 390x844 and mobile emulation)
//   VIEWPORT=1     screenshot only the viewport, not the full page
//   TOUCH='[[x,y]]' tap with touch points
//   PRE='js'       run this first (say, focus a field or open a dialog)
//   KEYS='["q","Control+k","Meta+k","Alt+s","Escape"]' real key presses through Chrome's input
//                  pipeline: a plain letter types into a focused field or plays the piano;
//                  modifiers Control (or Ctrl), Meta (or Cmd), Alt, Shift.
//                  Accesskeys (Alt+letter) do NOT fire over CDP: test those by hand.
// Exceptions and console errors print after the result.
import fs from "node:fs";
import { chrome } from "./chrome.mjs";

const [url, body, shot] = process.argv.slice(2);
const expr = /\.m?js$/.test(body) && fs.existsSync(body) ? fs.readFileSync(body, "utf8") : body;
const MOBILE = !!process.env.MOBILE;
const [W, H] = process.env.SIZE ? process.env.SIZE.split("x").map(Number) : MOBILE ? [390, 844] : [1000, 1400];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chrome(["--autoplay-policy=no-user-gesture-required", `--window-size=${W},${H}`]);
try {
	const { send, on } = await browser.tab();
	const logs = [];
	on((d) => {
		if (d.method === "Runtime.exceptionThrown") logs.push("EXC " + d.params.exceptionDetails.exception?.description);
		if (d.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(d.params.type)) logs.push(d.params.type + " " + d.params.args.map((a) => a.value ?? a.description).join(" "));
	});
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
	await browser.close();
	process.exit();
}
