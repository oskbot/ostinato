// Your own checkout, ready to work: node tools/worktree.mjs <topic>
// Makes /home/osk/piano/ostinato-<topic> on a new branch <topic> from jamal-chords, with the
// main checkout's node_modules linked in, so `npx ava` and `npx vite build` run at once.
// An existing one is left as it is.
//   node tools/worktree.mjs list         every worktree: branch, idle time, files changed vs jamal-chords
//   node tools/worktree.mjs prune [--yes] the ostinato-* ones whose branch is in jamal-chords, clean,
//                                         and idle an hour: says which (removes them, and their branch, with --yes)
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const MAIN = process.env.OSTINATO_MAIN || "/home/osk/piano/sctlib-piano";
const topic = process.argv[2];
// --no-optional-locks: looking must not touch anyone's index (its mtime is how idle a worktree is)
const git = (cwd, ...a) => execFileSync("git", ["--no-optional-locks", ...a], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

if (topic === "list" || topic === "prune") {
	const act = process.argv.includes("--yes");
	if (topic === "prune") git(MAIN, "worktree", "prune"); // folders already gone
	const ago = (ms) => (ms < 3600e3 ? `${Math.round(ms / 60e3)}m` : ms < 86400e3 ? `${Math.round(ms / 3600e3)}h` : `${Math.round(ms / 86400e3)}d`);
	const trees = git(MAIN, "worktree", "list", "--porcelain").split("\n\n").map((b) => ({ dir: b.match(/^worktree (.+)$/m)?.[1], branch: b.match(/^branch refs\/heads\/(.+)$/m)?.[1] })).filter((t) => t.dir && t.dir !== MAIN && fs.existsSync(t.dir));
	let pruned = 0;
	for (const t of trees) {
		const gitDir = git(t.dir, "rev-parse", "--absolute-git-dir");
		t.idle = Date.now() - Math.max(...["index", "HEAD"].map((f) => fs.statSync(`${gitDir}/${f}`, { throwIfNoEntry: false })?.mtimeMs || 0));
	}
	for (const { dir, branch, idle } of trees.sort((a, b) => a.idle - b.idle)) {
		const dirty = git(dir, "status", "--porcelain").split("\n").filter(Boolean);
		const files = git(dir, "diff", "--name-only", git(dir, "merge-base", "jamal-chords", "HEAD"), "HEAD").split("\n").filter(Boolean);
		const ahead = branch ? +git(dir, "rev-list", "--count", `jamal-chords..${branch}`) : 1;
		const merged = branch && !ahead;
		if (topic === "list") {
			const what = [merged ? "in jamal-chords" : `${ahead} commit${ahead === 1 ? "" : "s"} ahead`, files.length && `${files.length} files: ${files.slice(0, 4).join(" ")}${files.length > 4 ? " …" : ""}`, dirty.length && `${dirty.length} uncommitted`].filter(Boolean).join(", ");
			console.log(`${ago(idle).padStart(4)}  ${(branch || "(detached)").padEnd(28)} ${dir.replace(/^\/home\/osk\/piano\//, "")}  ${what}`);
			continue;
		}
		// only the ones this tool makes; the house's own checkouts and anything with work in it stay
		if (!dir.startsWith("/home/osk/piano/ostinato-") || !merged || dirty.length || idle < 3600e3) continue;
		pruned++;
		console.log(`${act ? "removing" : "would remove"} ${dir} (${branch}, idle ${ago(idle)})`);
		if (act) (git(MAIN, "worktree", "remove", dir), git(MAIN, "branch", "-d", branch));
	}
	if (topic === "prune") console.log(pruned ? (act ? `removed ${pruned}` : `${pruned} to remove; again with --yes to do it`) : "nothing to prune");
	process.exit(0);
}

if (!/^[a-z0-9][a-z0-9-]*$/.test(topic || "")) (console.log("usage: node tools/worktree.mjs <topic>, in lower case with dashes; or list; or prune [--yes]"), process.exit(1));
const dir = `/home/osk/piano/ostinato-${topic}`;
if (fs.existsSync(dir)) console.log(`${dir} is there already`);
else execFileSync("git", ["worktree", "add", "-q", dir, "-b", topic, "jamal-chords"], { cwd: MAIN, stdio: "inherit" });
if (!fs.existsSync(`${dir}/node_modules`)) fs.symlinkSync(`${MAIN}/node_modules`, `${dir}/node_modules`);
console.log(`ready: cd ${dir}  (branch ${topic}; land with node tools/deploy.mjs ${topic})`);
