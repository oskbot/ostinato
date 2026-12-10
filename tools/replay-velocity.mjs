// Plays three notes at velocity 30/70/127 on the keys, then plays that take back four ways, and checks each
// sounds as loud, note for note (the envelope peak, as a share of the loudest of the three), as when it was played:
//   take    home's Play on a saved take (?r=<id>)      loop    ↻, the last phrase looped
//   sketch  the same take's Play in the Sketchpad Edit
// The take also has to be told each note's velocity (liveMarks vs replayMarks), and the same notes.
// Usage: node tools/replay-velocity.mjs <url>   (exit 1 when any differs)
import { execFileSync } from "node:child_process";
const url = process.argv[2] || "https://oskbot.github.io/ostinato/";
const body = new URL("./replay-velocity.body.js", import.meta.url).pathname;
const out = execFileSync("node", [new URL("./check.mjs", import.meta.url).pathname, url, body], { env: { ...process.env, FLOW: "1" }, encoding: "utf8" });
const r = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
let bad = 0;
console.log("played ", r.live.join(" "), "(", r.liveMarks.join(" "), ")");
for (const k of ["replay", "loop", "sketch"]) {
	const ok = r[k].length === 3 && r[k].every((x, i) => Math.abs(x - r.live[i]) <= 0.03);
	if (!ok) bad++;
	console.log(k.padEnd(7), r[k].join(" "), ok ? "ok" : "DIFFERENT");
}
if (r.replayMarks.join() !== r.liveMarks.join()) (bad++, console.log("take velocities", r.replayMarks.join(" ")));
process.exit(bad ? 1 : 0);
