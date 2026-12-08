// Serve this checkout's build/ on a port, read from disk on every request, so a fresh
// `npx vite build` shows at once (vite preview keeps serving the old one).
// Usage: node tools/preview.mjs start|restart|stop [port, default 4173]
// The pid sits in /tmp/ostinato-preview-<port>.pid; stop kills only that pid (never pkill -f).
// Build without BASE_PATH: pages are at http://localhost:<port>/ex, /library…
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const [cmd = "start", port = "4173"] = process.argv.slice(2);
const pidFile = `/tmp/ostinato-preview-${port}.pid`;
const root = new URL("../build/", import.meta.url).pathname;
const running = () => { try { const pid = +fs.readFileSync(pidFile, "utf8"); process.kill(pid, 0); return pid; } catch { return 0; } };
const stop = () => { const pid = running(); if (pid) process.kill(pid); fs.rmSync(pidFile, { force: true }); return pid; };

if (cmd === "serve") {
	const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };
	const file = (p) => [p, p + ".html", path.join(p, "index.html")].find((f) => f.startsWith(root) && fs.existsSync(f) && fs.statSync(f).isFile());
	http.createServer((req, res) => {
		const p = path.join(root, path.normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)));
		const f = file(p.replace(/\/$/, "")) || file(p);
		if (!f) return res.writeHead(404).end("not found");
		res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream", "cache-control": "no-store" });
		fs.createReadStream(f).pipe(res);
	}).listen(+port, "127.0.0.1");
} else if (cmd === "stop") {
	console.log(stop() ? `stopped :${port}` : `nothing on :${port}`);
} else if (cmd === "start" || cmd === "restart") {
	if (cmd === "restart") stop();
	if (running()) console.log(`already serving ${root} on http://localhost:${port}`);
	else {
		const child = spawn(process.execPath, [new URL(import.meta.url).pathname, "serve", port], { detached: true, stdio: "ignore" });
		fs.writeFileSync(pidFile, String(child.pid));
		child.unref();
		console.log(`serving ${root} on http://localhost:${port} (pid ${child.pid})`);
	}
} else console.log("usage: node tools/preview.mjs start|restart|stop [port]");
