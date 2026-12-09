import { sveltekit } from "@sveltejs/kit/vite";
import adapter from "@sveltejs/adapter-static";
import { markdownPages } from "./tools/md-plugin.mjs";
import { defineConfig } from "vite";
import { execFileSync } from "node:child_process";

// the build's version is its commit, as in version.txt: the service worker keeps one cache per version
const commit = (() => {
	try { return execFileSync("git", ["rev-parse", "--short=7", "HEAD"], { encoding: "utf8" }).trim(); } catch { return String(Date.now()); }
})();

export default defineConfig({
	plugins: [
		// pages are markdown in src/content; a root-relative link climbs from the page's own depth
		markdownPages(),
		sveltekit({
			extensions: [".svelte", ".md"],
			adapter: adapter(),
			// e.g. BASE_PATH=/ostinato for internet4000.github.io/ostinato
			paths: { base: process.env.BASE_PATH ?? "" },
			version: { name: process.env.VERSION ?? commit },
		}),
	],
});
