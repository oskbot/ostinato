// Open every route at phone sizes and report anything that makes a page scroll sideways
// or sticks out past the screen (ignoring things inside their own horizontal scroller).
// Usage: node tools/sweep.mjs <base-url> [routes-file | -] [widths, default 320,360,390,430]
// Routes: one path per line ("" is home); without a file (or with - or ""), every page in the
// repo's build/ (run `npx vite build` first). Disabled inputs don't count as tap targets.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
const [base, file, widths = "320,360,390,430"] = process.argv.slice(2);
const build = new URL("../build/", import.meta.url).pathname;
const routes = file && file !== "-"
	? fs.readFileSync(file, "utf8").split("\n").filter((l, i, a) => i < a.length - 1 || l)
	: fs.globSync("**/*.html", { cwd: build }).map((f) => f.replace(/\.html$/, "").replace(/(^|\/)index$/, "")).sort();
const bin = fs.globSync(os.homedir() + "/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell")[0];
const port = Number(process.env.CDP_PORT) || 9400 + Math.floor(Math.random() * 2000);
const chrome = spawn(bin, [`--remote-debugging-port=${port}`, `--user-data-dir=/tmp/cdp-${port}`, "--no-sandbox", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) pending.get(d.id)(d), pending.delete(d.id); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const probe = `(() => {
  const W = innerWidth, out = [];
  for (const el of [document.documentElement, document.body, document.querySelector("#content")]) if (el && el.scrollWidth > el.clientWidth + 1) out.push((el.id||el.tagName) + " scrolls " + el.scrollWidth);
  const scroller = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if ((o === "auto" || o === "scroll") && p.id !== "content") return true; } return false; };
  for (const e of document.querySelectorAll("body *")) { const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1) && !scroller(e) && getComputedStyle(e).position !== "fixed") { out.push(e.tagName.toLowerCase() + (e.getAttribute("name") ? "[name=" + e.getAttribute("name") + "]" : "") + " " + Math.round(r.left) + "→" + Math.round(r.right)); if (out.length > 6) break; } }
  const small = [...document.querySelectorAll("#content button, #content a, #content input")].filter(b => { const r = b.getBoundingClientRect(); return !b.closest("label") && !b.disabled && r.width && r.height < 24 && getComputedStyle(b).display !== "inline"; }).length;
  if (small) out.push(small + " tap targets under 24px");
  return out;
})()`;
let bad = 0;
for (const w of widths.split(",").map(Number)) {
	await send("Emulation.setDeviceMetricsOverride", { width: w, height: 800, deviceScaleFactor: 1, mobile: true });
	for (const r of routes) {
		await send("Page.navigate", { url: base + "/" + r });
		await sleep(900);
		const v = (await send("Runtime.evaluate", { expression: probe, returnByValue: true })).result?.result?.value || ["?"];
		if (v.length) { bad++; console.log(w, "/" + r, "\n   " + v.join("\n   ")); }
	}
}
console.log(bad ? `${bad} problems` : "all clean");
ws.close(); chrome.kill();
