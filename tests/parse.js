import test from "ava";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

// a file cut short by a bad edit (the read tool truncates past 50KB, see AGENTS.md) still
// looks like valid-ish JS to some tools; this fails ava on it, not a build minutes later
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith(".js") ? [path.join(dir, e.name)] : []));

test("every src/lib JS file parses", (t) => {
	const bad = [];
	for (const f of walk("src/lib")) {
		try {
			execFileSync(process.execPath, ["--check", f], { stdio: "pipe" });
		} catch (e) {
			bad.push(`${f}: ${(e.stderr || e.stdout || e.message).toString().trim().split("\n")[0]}`);
		}
	}
	t.deepEqual(bad, []);
});
