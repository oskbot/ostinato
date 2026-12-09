import test from "ava";
import fs from "node:fs";
import { scanEvents } from "../tools/events.mjs";

// src/content/docs/events.md lists every event: "- `name` … from `a`, `b`; to `c`." (or "to nobody.")
const page = fs.readFileSync("src/content/docs/events.md", "utf8");
const listed = new Map();
for (const line of page.split("\n")) {
	const m = line.match(/^- `([^`]+)`.*: from (.+?); to (.+)\.$/);
	if (!m) continue;
	const files = (s) => [...s.matchAll(/`([^`]+)`/g)].map((f) => f[1]).sort();
	listed.set(m[1], { senders: files(m[2]), listeners: m[3] === "nobody" ? [] : files(m[3]) });
}
const code = scanEvents();
const docs = fs.readdirSync("src/content/docs/components").map((f) => fs.readFileSync(`src/content/docs/components/${f}`, "utf8")).join("\n");

test("every event sent is on the events page, and every one there is sent", (t) => {
	t.true(listed.size > 40, "the page parses");
	t.deepEqual([...code.keys()].filter((n) => !listed.has(n)).sort(), [], "sent but not on /docs/events");
	t.deepEqual([...listed.keys()].filter((n) => !code.has(n)).sort(), [], "on /docs/events but never sent");
});

test("the page names who sends and who listens, as the code does", (t) => {
	for (const [name, { senders, listeners }] of code) {
		if (!listed.has(name)) continue;
		t.deepEqual(listed.get(name).senders, [...senders].sort(), `${name}: sent from`);
		t.deepEqual(listed.get(name).listeners, [...listeners].sort(), `${name}: heard by`);
	}
});

test("an event nobody in the app hears is an element's own, documented on its page", (t) => {
	const unheard = [...code].filter(([, e]) => !e.listeners.size).map(([n]) => n);
	t.deepEqual(unheard.filter((n) => !docs.includes(`\`${n}`)), [], "sent with no listener and no docs: dead, remove it");
});
