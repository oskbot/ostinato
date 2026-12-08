import { sveltekit } from "@sveltejs/kit/vite";
import adapter from "@sveltejs/adapter-static";
import { markdownPages } from "./tools/md-plugin.mjs";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [
		// pages are markdown in src/content; a root-relative link climbs from the page's own depth
		markdownPages(),
		sveltekit({
			extensions: [".svelte", ".md"],
			adapter: adapter(),
			// e.g. BASE_PATH=/ostinato for internet4000.github.io/ostinato
			paths: { base: process.env.BASE_PATH ?? "" },
		}),
	],
});
