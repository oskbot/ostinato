// A headless Chrome of our own, for check.mjs and sweep.mjs: its own profile in a fresh
// /tmp/cdp-* folder, removed on exit; a debugging port Chrome picks itself (port 0, read
// back from the profile), so we never attach to anyone else's browser.
// const browser = await chrome(["--window-size=390,844"]); const tab = await browser.tab();
// await tab.send("Page.navigate", { url }); tab.on((msg) => …); await browser.close();
// CHROME_LANG=de (or fr): the browser says it speaks that language (navigator.languages), so the
// site starts in it: how to check or sweep the German or French interface.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const bin = () => fs.globSync(os.homedir() + "/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell")[0];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function chrome(args = []) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cdp-"));
	const proc = spawn(bin(), ["--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-sandbox", ...(process.env.CHROME_LANG ? [`--lang=${process.env.CHROME_LANG}`, `--accept-lang=${process.env.CHROME_LANG}`] : []), ...args, "about:blank"], { stdio: "ignore", detached: true });
	const exited = new Promise((r) => proc.on("exit", r));
	// Chrome and its helper processes are one group: end them all, then the profile
	const kill = () => { try { process.kill(-proc.pid, "SIGKILL"); } catch {} };
	const rm = () => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
	const close = async () => (kill(), await exited, await sleep(100), rm());
	process.on("exit", () => (kill(), rm()));
	for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(sig, () => process.exit(130));
	let port;
	for (let i = 0; i < 100 && !port; i++) {
		await sleep(100);
		try { port = fs.readFileSync(path.join(dir, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch {}
	}
	if (!port) throw new Error("Chrome did not start");
	const http = `http://127.0.0.1:${port}`;
	// the first tab is the blank page Chrome opened; more come from /json/new.
	// Several callers can call tab() at once (sweep.mjs's workers): read-then-set "first"
	// synchronously, before any await, or two of them would both see it true and share
	// Chrome's one starting tab, each blind to the other's navigations (what made full
	// sweeps flaky under load: one route's page quietly probed under another's name).
	let first = true;
	const tab = async () => {
		const useFirst = first;
		first = false;
		const t = useFirst ? (await (await fetch(`${http}/json`)).json()).find((x) => x.type === "page") : await (await fetch(`${http}/json/new?about:blank`, { method: "PUT" })).json();
		const ws = new WebSocket(t.webSocketDebuggerUrl);
		await new Promise((r) => (ws.onopen = r));
		let id = 0;
		const pending = new Map(), listeners = [];
		ws.onmessage = (m) => {
			const d = JSON.parse(m.data);
			if (d.id && pending.has(d.id)) pending.get(d.id)(d), pending.delete(d.id);
			else listeners.forEach((f) => f(d));
		};
		const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
		return { send, on: (f) => listeners.push(f), close: () => ws.close() };
	};
	return { tab, close };
}
