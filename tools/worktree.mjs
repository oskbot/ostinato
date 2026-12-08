// Your own checkout, ready to work: node tools/worktree.mjs <topic>
// Makes /home/osk/piano/ostinato-<topic> on a new branch <topic> from jamal-chords, with the
// main checkout's node_modules linked in, so `npx ava` and `npx vite build` run at once.
// An existing one is left as it is.
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const MAIN = process.env.OSTINATO_MAIN || "/home/osk/piano/sctlib-piano";
const topic = process.argv[2];
if (!/^[a-z0-9][a-z0-9-]*$/.test(topic || "")) (console.log("usage: node tools/worktree.mjs <topic>, in lower case with dashes"), process.exit(1));
const dir = `/home/osk/piano/ostinato-${topic}`;
if (fs.existsSync(dir)) console.log(`${dir} is there already`);
else execFileSync("git", ["worktree", "add", "-q", dir, "-b", topic, "jamal-chords"], { cwd: MAIN, stdio: "inherit" });
if (!fs.existsSync(`${dir}/node_modules`)) fs.symlinkSync(`${MAIN}/node_modules`, `${dir}/node_modules`);
console.log(`ready: cd ${dir}  (branch ${topic}; land with node tools/deploy.mjs ${topic})`);
