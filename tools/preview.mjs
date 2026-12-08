// Serve the build/ of the checkout you're in (even one whose own tools are older) on a port, read from disk on every request, so a fresh
// `npx vite build` shows at once (vite preview keeps serving the old one).
// Usage: npm run preview (= restart), or node tools/preview.mjs start|restart|stop|url [port]
// The port comes from the branch name (4200–4999), so two worktrees never share one.
// The pid sits in /tmp/ostinato-preview-<port>.pid; stop kills only that pid (never pkill -f).
// Build without BASE_PATH: pages are at http://127.0.0.1:<port>/ex, /library… It listens on
// 127.0.0.1 only and says so: "localhost" may resolve to IPv6 (::1) and find nothing.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";

const git = (...a) => { try { return execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };
const top = git("rev-parse", "--show-toplevel") || new URL("..", import.meta.url).pathname;
const branch = () => git("branch", "--show-current");
const fromBranch = (b) => String(4200 + ([...b].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 800));
const [cmd = "restart", port = fromBranch(branch()), served] = process.argv.slice(2);
const url = `http://127.0.0.1:${port}`;
const pidFile = `/tmp/ostinato-preview-${port}.pid`;
const root = served || path.join(top, "build") + "/";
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
} else if (cmd === "url") {
	console.log(url);
} else if (cmd === "stop") {
	console.log(stop() ? `stopped :${port}` : `nothing on :${port}`);
} else if (cmd === "start" || cmd === "restart") {
	if (cmd === "restart") stop();
	if (running()) console.log(`already serving ${root} on ${url}`);
	else {
		const child = spawn(process.execPath, [new URL(import.meta.url).pathname, "serve", port, root], { detached: true, stdio: "ignore" });
		fs.writeFileSync(pidFile, String(child.pid));
		child.unref();
		await new Promise((r) => setTimeout(r, 400));
		if (running()) console.log(`serving ${root} on ${url} (pid ${child.pid})`);
		else (fs.rmSync(pidFile, { force: true }), console.log(`port ${port} is taken by something else; give another: node tools/preview.mjs restart <port>`), process.exit(1));
	}
} else console.log("usage: node tools/preview.mjs start|restart|stop|url [port]");
