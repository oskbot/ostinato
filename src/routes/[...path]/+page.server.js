import { heading_slug } from "mdsvex";

export const prerender = true;

// "on this page": the headings of a markdown page, read at build time, with the ids mdsvex gives them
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
		let id = heading_slug(label);
		const n = seen.get(id) || 0;
		seen.set(id, n + 1);
		if (n) id += "-" + n;
		return { depth: hashes.length, label, id };
	});
	return { toc };
};
