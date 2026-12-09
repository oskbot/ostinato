// No two shortcuts on one rendered page may share a key: scans the real build/, so it's
// true for what's actually on the page, not a declared scope. Run after `npx vite build`
// (skips quietly if there's no build/ yet, same as a fresh checkout before its first build).
import test from "ava";
import fs from "node:fs";
import path from "node:path";
import { SHORTCUTS, isAccesskey } from "../src/lib/ui/shortcuts.js";

const buildDir = new URL("../build", import.meta.url).pathname;

function htmlFiles(dir) {
	const out = [];
	for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, name.name);
		if (name.isDirectory()) out.push(...htmlFiles(p));
		else if (name.name.endsWith(".html")) out.push(p);
	}
	return out;
}

// every combo a shortcut="id" on this page resolves to, accesskey and aria-keyshortcuts combos alike;
// a docs page's own <pre><code> sample isn't a live element, so it's not counted
function combosOf(html) {
	const live = html.replace(/<pre[\s\S]*?<\/pre>/g, "");
	const combos = [];
	for (const m of live.matchAll(/\bshortcut="([^"]+)"/g)) for (const combo of SHORTCUTS[m[1]] || []) combos.push(combo);
	return combos;
}

test("no two shortcuts on one built page share a key", (t) => {
	if (!fs.existsSync(buildDir)) return t.pass("no build/ yet; run after npx vite build");
	for (const file of htmlFiles(buildDir)) {
		const seen = new Map();
		for (const combo of combosOf(fs.readFileSync(file, "utf8"))) {
			const key = isAccesskey(combo) ? combo.toLowerCase() : combo; // an accesskey and a dispatched combo never clash on one letter either
			if (seen.has(key)) t.fail(`${path.relative(buildDir, file)}: "${key}" used by both ${seen.get(key)} and this shortcut`);
			seen.set(key, combo);
		}
		t.pass();
	}
});
