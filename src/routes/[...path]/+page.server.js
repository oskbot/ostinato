import { uniqueSlug } from "#lib/md.js";

export const prerender = true;

// "on this page": the headings of a markdown page, read at build time, with the
// same ids the markdown renderer gives them (tools/md-plugin.mjs, same algorithm)
const raw = import.meta.glob("/src/content/**/*.md", { query: "?raw", import: "default" });
const plain = (md) =>
	md
		.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
		.replace(/[`*_]/g, "")
		.trim();

export const load = async ({ params }) => {
	const file = Object.keys(raw).find((f) => f.replace(/^\/src\/content\//, "").replace(/\.md$/, "").replace(/(^|\/)index$/, "") === params.path);
	if (!file) return { toc: [] };
	const text = (await raw[file]()).replace(/^---[\s\S]*?---/, "").replace(/```[\s\S]*?```/g, "");
	const seen = new Map();
	const toc = [...text.matchAll(/^(#{2,3})\s+(.+?)\s*#*$/gm)].map(([, hashes, md]) => {
		const label = plain(md);
		return { depth: hashes.length, label, id: uniqueSlug(label, seen) };
	});
	return { toc };
};
