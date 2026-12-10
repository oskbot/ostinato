// Every night: jamal-chords as it is, built in a throwaway worktree, served on its own port, then the
// full walk (both sizes), the full sweep (every page at 320,390) and text contrast (WCAG AA, every page
// in light and dark, the dock's lit keys too; its self-test first). Prints only what failed; silent
// and exit 0 when all is well. node tools/nightly.mjs
import fs from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";

const MAIN = process.env.OSTINATO_MAIN || "/home/osk/piano/sctlib-piano", PORT = "4199";
const tools = new URL(".", import.meta.url).pathname;
const tmp = fs.mkdtempSync("/tmp/ostinato-nightly-");
const run = (cmd, args, cwd = tmp) => spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 1 << 26 });
const out = [];
try {
	execFileSync("git", ["worktree", "add", "-q", "--detach", tmp, "jamal-chords"], { cwd: MAIN });
	fs.symlinkSync(`${MAIN}/node_modules`, `${tmp}/node_modules`);
	const sha = execFileSync("git", ["rev-parse", "--short=7", "HEAD"], { cwd: tmp, encoding: "utf8" }).trim();
	run("npx", ["vite", "build"]);
	if (!fs.existsSync(`${tmp}/build/ex.html`)) out.push("build fails");
	else {
		run("node", [`${tools}preview.mjs`, "restart", PORT, `${tmp}/build/`]);
		const url = `http://127.0.0.1:${PORT}`;
		const walk = run("node", [`${tools}walk.mjs`, url, "320,390"]);
		if (walk.status) out.push(...walk.stdout.split("\n").filter((l) => / FAIL /.test(l)).map((l) => "walk " + l), walk.stdout.trim().split("\n").at(-1));
		const sweep = run("node", [`${tools}sweep.mjs`, url, "-", "320,390"]);
		if (sweep.status) out.push("sweep:", sweep.stdout.trim());
		const selftest = run("node", [`${tools}contrast.mjs`, "test"]);
		if (selftest.status) out.push("contrast self-test:", (selftest.stdout + selftest.stderr).trim());
		const contrast = run("node", [`${tools}contrast.mjs`, url, "-"]);
		if (contrast.status) out.push("contrast:", (contrast.stdout + contrast.stderr).trim());
		run("node", [`${tools}preview.mjs`, "stop", PORT]);
	}
	if (out.length) console.log(`nightly jamal-chords ${sha}:\n${out.join("\n")}`);
} finally {
	spawnSync("git", ["worktree", "remove", "--force", tmp], { cwd: MAIN });
}
process.exit(out.length ? 1 : 0);
