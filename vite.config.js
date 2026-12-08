import { sveltekit } from "@sveltejs/kit/vite";
import adapter from "@sveltejs/adapter-static";
import { markdownPages } from "./tools/md-plugin.mjs";
import { defineConfig } from "vite";

const base = process.env.BASE_PATH ?? "";

export default defineConfig({
	plugins: [
		// pages are markdown in src/content; root links like /ex get the base path baked in
		markdownPages({ base }),
		sveltekit({
			extensions: [".svelte", ".md"],
			adapter: adapter(),
			// e.g. BASE_PATH=/ostinato for internet4000.github.io/ostinato
			paths: { base },
		}),
	],
});
