// Land jamal-chords: one deploy at a time, from a clean main checkout to the live site.
// Usage: node tools/deploy.mjs [branch] ["<who: your thread or name>"], in either order
//   (an argument that names a local branch is the branch; who defaults to the branch)
// Takes a lock (waits, says who holds it); refuses a dirty or mid-merge main checkout;
// refuses a branch whose own worktree has uncommitted changes, or that adds no commits
// to jamal-chords (nothing of it would be deployed); merges the branch, if given, into
// jamal-chords (on a conflict: aborts, says which files);
// runs ava; builds HEAD with BASE_PATH=/ostinato in its own temporary worktree (never the
// shared build/); only then pushes oskbot main+sveltekit and puts the build on gh-pages via /tmp/ghp, synced from
// the remote first; then waits until https://oskbot.github.io/ostinato/version.txt shows the sha.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";

const MAIN = process.env.OSTINATO_MAIN || "/home/osk/piano/sctlib-piano";
const PAGES = "/tmp/ghp", LOCK = "/tmp/ostinato-deploy.lock", HOLDER = LOCK + ".holder";
const REMOTE = "https://github.com/oskbot/ostinato.git", LIVE = "https://oskbot.github.io/ostinato/";
const AUTH = ["-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential"];
const isBranch = (b) => b && b !== "jamal-chords" && !spawnSync("git", ["show-ref", "-q", "--verify", `refs/heads/${b}`], { cwd: MAIN }).status;
const args = process.argv.slice(2), branch = args.find(isBranch), who = args.find((a) => a !== branch) || branch || process.env.USER;
const say = (...a) => console.log("deploy:", ...a);
if (args.length > 1 && !branch) (say(`no local branch among: ${args.join(", ")}`), process.exit(1));
const run = (cmd, args, cwd = MAIN) => execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
const git = (args, cwd = MAIN) => run("git", args, cwd);

// the lock: run this same script again under flock, waiting if someone else has it
if (!process.env.OSTINATO_DEPLOY_LOCKED) {
	const again = (wait) => spawnSync("flock", [...(wait ? [] : ["-n"]), "-E", "75", LOCK, process.execPath, ...process.argv.slice(1)], { stdio: "inherit", env: { ...process.env, OSTINATO_DEPLOY_LOCKED: "1" } }).status;
	let status = again(false);
	if (status === 75) {
		say("waiting for the lock, held by", fs.existsSync(HOLDER) ? fs.readFileSync(HOLDER, "utf8").trim() : "someone");
		status = again(true);
	}
	process.exit(status ?? 1);
}
fs.writeFileSync(HOLDER, `${who} (pid ${process.pid}, since ${new Date().toISOString()})\n`);

if (git(["status", "--porcelain"]) || fs.existsSync(`${MAIN}/.git/MERGE_HEAD`)) {
	say(`${MAIN} is dirty or mid-merge; commit or finish first`);
	process.exit(1);
}
if (git(["branch", "--show-current"]) !== "jamal-chords") (say(`${MAIN} is not on jamal-chords`), process.exit(1));
const before = git(["rev-parse", "HEAD"]);
if (branch) {
	const wtList = git(["worktree", "list", "--porcelain"]);
	const blocks = wtList.split("\n\n");
	const wt = blocks.find((b) => b.includes(`branch refs/heads/${branch}\n`) || b.endsWith(`branch refs/heads/${branch}`));
	const wtPath = wt && wt.match(/^worktree (.+)$/m)?.[1];
	if (wtPath && git(["status", "--porcelain"], wtPath)) {
		say(`${wtPath} (branch ${branch}) has uncommitted changes; commit or stash first`);
		process.exit(1);
	}
	if (!git(["log", "--oneline", `jamal-chords..${branch}`])) {
		say(`${branch} adds no commits to jamal-chords; nothing to deploy`);
		process.exit(1);
	}
	const merged = spawnSync("git", ["merge", "--no-edit", "-q", branch], { cwd: MAIN, encoding: "utf8" });
	if (merged.status) {
		const files = git(["diff", "--name-only", "--diff-filter=U"]);
		spawnSync("git", ["merge", "--abort"], { cwd: MAIN });
		say(`merging ${branch} failed, nothing changed${files ? "; conflicts in:\n  " + files.split("\n").join("\n  ") : ":\n" + merged.stderr + merged.stdout}`);
		process.exit(1);
	}
	say(`merged ${branch}`);
} else say("no branch given: landing jamal-chords as it is");
const sha = git(["rev-parse", "--short=7", "HEAD"]);
say(`landing ${sha} (${git(["log", "-1", "--format=%s"])})`);
// tests and the build first: nothing is pushed unless both pass
let tmp;
const fail = (what) => {
	if (tmp) git(["worktree", "remove", "--force", tmp]);
	if (branch) git(["reset", "-q", "--hard", before]);
	say(`${what}${branch ? `; took ${branch} back out, jamal-chords is as it was` : ""}`);
	process.exit(1);
};
try { run("npx", ["ava"]); } catch { fail("tests fail"); }

// build HEAD in a throwaway worktree, so nobody's build/ or .svelte-kit is touched
tmp = fs.mkdtempSync("/tmp/ostinato-build-");
try {
	git(["worktree", "add", "-q", "--detach", tmp, sha]);
	fs.symlinkSync(`${MAIN}/node_modules`, `${tmp}/node_modules`);
	try { execFileSync("npx", ["vite", "build"], { cwd: tmp, env: { ...process.env, BASE_PATH: "/ostinato" }, stdio: "ignore" }); } catch {}
	if (!fs.existsSync(`${tmp}/build/ex.html`)) fail("the build fails (npx vite build)");
	fs.writeFileSync(`${tmp}/build/version.txt`, sha + "\n");

	git([...AUTH, "push", "-q", "oskbot", "HEAD:main", "HEAD:sveltekit"]);
	say("pushed main and sveltekit");
	git(["fetch", "-q", REMOTE, "gh-pages"], PAGES);
	git(["reset", "-q", "--hard", "FETCH_HEAD"], PAGES);
	for (const f of fs.readdirSync(PAGES)) if (f !== ".git") fs.rmSync(`${PAGES}/${f}`, { recursive: true, force: true });
	fs.cpSync(`${tmp}/build`, PAGES, { recursive: true });
	fs.writeFileSync(`${PAGES}/.nojekyll`, "");
	git(["add", "-A"], PAGES);
	if (!git(["status", "--porcelain"], PAGES)) say("gh-pages already has this build");
	else git(["-c", "user.name=Jamal", "-c", "user.email=jamal@radio4000.local", "commit", "-q", "-m", `Site build of ${sha}`], PAGES);
	git([...AUTH, "push", "-q", REMOTE, "HEAD:gh-pages"], PAGES);
	say(`gh-pages ${git(["rev-parse", "--short=7", "HEAD"], PAGES)} pushed; waiting for ${LIVE}`);
} finally {
	git(["worktree", "remove", "--force", tmp]);
}

for (let i = 0; i < 40; i++) {
	await new Promise((r) => setTimeout(r, 10000));
	const live = await fetch(`${LIVE}version.txt?${Date.now()}`, { cache: "no-store" }).then((r) => (r.ok ? r.text() : ""), () => "");
	if (live.trim() === sha) {
		say(`live: ${LIVE} serves ${sha} after ${(i + 1) * 10} s`);
		process.exit(0);
	}
}
say(`not live after 400 s; ${LIVE}version.txt still shows something else`);
process.exit(1);
