import test from "ava";
import fs from "node:fs";
import path from "node:path";
import { SHORTCUTS, isAccesskey } from "../src/lib/ui/shortcuts.js";

const root = new URL("../src", import.meta.url).pathname;
// key-shortcuts.js is the one place allowed to write accesskey/aria-keyshortcuts: it reads SHORTCUTS and sets them at runtime
const DISPATCHER = path.join(root, "lib/ui/key-shortcuts.js");

function files(dir) {
	const out = [];
	for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, name.name);
		if (name.isDirectory()) out.push(...files(p));
		else if (/\.(js|svelte)$/.test(name.name)) out.push(p);
	}
	return out;
}

test("no component hard-codes accesskey= or aria-keyshortcuts=: they name a shortcut= action, the registry holds the key", (t) => {
	for (const file of files(root)) {
		if (file === DISPATCHER) continue;
		const text = fs.readFileSync(file, "utf8");
		for (const attr of ["accesskey=", "aria-keyshortcuts="]) t.false(text.includes(attr), `${path.relative(root, file)} hard-codes ${attr}`);
	}
});

test("every key in the registry is a non-empty list of strings", (t) => {
	for (const [id, combos] of Object.entries(SHORTCUTS)) {
		t.true(Array.isArray(combos) && combos.length > 0, id);
		for (const combo of combos) t.is(typeof combo, "string", `${id}: ${combo}`);
	}
});

test("no two shortcuts built by the same file's own template share a key (they render together)", (t) => {
	for (const file of files(root)) {
		const ids = [...fs.readFileSync(file, "utf8").matchAll(/\bshortcut="([^"]+)"/g)].map((m) => m[1]);
		const seen = new Map();
		for (const id of ids) {
			for (const combo of SHORTCUTS[id] || []) {
				const key = isAccesskey(combo) ? combo.toLowerCase() : combo;
				const other = seen.get(key);
				if (other && other !== id) t.fail(`${path.relative(root, file)}: "${key}" used by both ${other} and ${id}`);
				seen.set(key, id);
			}
		}
	}
	t.pass();
});

test("isAccesskey: a bare letter or , . is one, a combo with a modifier or an Arrow is not", (t) => {
	t.true(isAccesskey("h"));
	t.true(isAccesskey(","));
	t.true(isAccesskey("."));
	t.false(isAccesskey("ArrowLeft"));
	t.false(isAccesskey("Control+K"));
	t.false(isAccesskey("Shift+ArrowUp"));
});
