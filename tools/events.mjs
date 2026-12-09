// Finds the events the app sends and who hears them, by reading the source.
// Used by tests/events.js against the list in src/content/docs/events.md; run it to print what the code sends and hears.
import fs from "node:fs";
import path from "node:path";

const walk = (dir) =>
	fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
		e.isDirectory() ? walk(path.join(dir, e.name)) : /\.(js|svelte)$/.test(e.name) ? [path.join(dir, e.name)] : [],
	);

// how the docs page names a file: its path under src/lib, or under src for routes, without extension
export const label = (f) => f.replace(/^src\/(lib\/)?/, "").replace(/\.(js|svelte)$/, "");

// DOM events the browser sends itself: a listener for these is not ours to list
const NATIVE = new Set("change input message".split(" "));

// the first argument of a call starting at `i` (just past the open paren)
function firstArg(src, i) {
	let depth = 0;
	for (let j = i; j < src.length; j++) {
		const c = src[j];
		if ("([{".includes(c)) depth++;
		else if (")]}".includes(c)) {
			if (!depth) return src.slice(i, j);
			depth--;
		} else if (c === "," && !depth) return src.slice(i, j);
	}
	return "";
}
const strings = (s) => [...s.matchAll(/(["'`])([a-z][\w:-]*)\1/gi)].map((m) => m[2]);

/** @returns {Map<string, {senders: Set<string>, listeners: Set<string>}>} */
export function scanEvents(root = "src") {
	const events = new Map();
	const get = (name) => events.get(name) || events.set(name, { senders: new Set(), listeners: new Set() }).get(name);
	const files = walk(root);
	// comments out, so a name in a comment is neither sent nor heard
	const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/<!--[\s\S]*?-->/g, "").replace(/(^|[^:"'\\])\/\/.*$/gm, "$1");
	const sources = files.map((f) => [label(f), bare(fs.readFileSync(f, "utf8"))]);
	const sendSites = new Map(); // file -> Set of [start,end) ranges of sending calls
	for (const [file, src] of sources) {
		const consts = Object.fromEntries([...src.matchAll(/const (\w+) = (["'])([\w:-]+)\2/g)].map((m) => [m[1], m[3]]));
		const ranges = [];
		// new CustomEvent(x) / new Event(x), and the small helpers that wrap them: emit(x), send(x)
		for (const m of src.matchAll(/(?:new (?:Custom)?Event|\bemit|\bsend)\(/g)) {
			const start = m.index + m[0].length;
			const arg = firstArg(src, start);
			ranges.push([start, start + arg.length]);
			const names = strings(arg);
			if (!names.length && consts[arg.trim()]) names.push(consts[arg.trim()]);
			for (const n of names) if (!NATIVE.has(n)) get(n).senders.add(file);
		}
		sendSites.set(file, ranges);
	}
	// heard: the name named anywhere else as a string (addEventListener("x"), a loop over ["x", "y"], a const)
	for (const [file, src] of sources) {
		const ranges = sendSites.get(file);
		for (const m of src.matchAll(/(["'])([a-z][\w:-]*)\1/gi)) {
			if (!events.has(m[2]) || ranges.some(([a, b]) => m.index >= a && m.index < b)) continue;
			if (/const \w+ = $/.test(src.slice(m.index - 40, m.index)) && /new CustomEvent\(\s*\w+/.test(src)) {
				// a const naming the event: heard only if it's also passed to addEventListener
				const id = src.slice(m.index - 40, m.index).match(/const (\w+) = $/)[1];
				if (!new RegExp(`addEventListener\\(\\s*${id}\\b`).test(src)) continue;
			}
			events.get(m[2]).listeners.add(file);
		}
	}
	return events;
}

if (import.meta.url === `file://${process.argv[1]}`) {
	for (const [name, { senders, listeners }] of [...scanEvents()].sort())
		console.log(`${name}\n  sent: ${[...senders].join(" ")}\n  heard: ${[...listeners].join(" ") || "-"}`);
}
