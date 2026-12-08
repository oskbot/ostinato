import { sveltekit } from "@sveltejs/kit/vite";
import adapter from "@sveltejs/adapter-static";
import { mdsvex } from "mdsvex";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [
		// pages are markdown in src/content; root links like /ex get the base path
		mdsvex({ extensions: [".md"], links: { base: { import: "resolve", from: "$app/paths" } }, heading_ids: true }),
		sveltekit({
			extensions: [".svelte", ".md"],
			adapter: adapter(),
			// e.g. BASE_PATH=/ostinato for internet4000.github.io/ostinato
			paths: { base: process.env.BASE_PATH ?? "" },
		}),
	],
});
