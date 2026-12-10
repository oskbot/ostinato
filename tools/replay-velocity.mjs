// Plays three notes at velocity 30/70/127 on the keys, then replays that take (?r=<id>, the Play
// button) and checks the replay sounds them at the same velocities and about the same length.
// Usage: node tools/replay-velocity.mjs <url>   (exit 1 when they differ)
import { execFileSync } from "node:child_process";
const url = process.argv[2] || "https://oskbot.github.io/ostinato/";
const body = new URL("./replay-velocity.body.js", import.meta.url).pathname;
const out = execFileSync("node", [new URL("./check.mjs", import.meta.url).pathname, url, body], { env: { ...process.env, FLOW: "1" }, encoding: "utf8" });
const r = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
const long = r.liveLen.every((l, i) => Math.abs(l - r.replayLen[i]) < 120);
console.log(r.live, "->", r.replay, long ? "(lengths ok)" : "(lengths differ)");
if (r.live !== r.replay || !long) process.exit(1);
