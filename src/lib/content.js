// Every page lives as markdown in src/content; its path is its url.
// src/content/ex/practice/005-four-chord-loop.md -> /ex/practice/005-four-chord-loop
const modules = import.meta.glob("/src/content/**/*.md");
// ?metadata loads only the frontmatter, so the list stays tiny
const metadata = import.meta.glob("/src/content/**/*.md", { eager: true, query: "?metadata", import: "default" });

const toPath = (file) => file.replace(/^\/src\/content\//, "").replace(/\.md$/, "").replace(/(^|\/)index$/, "");

export const pages = Object.keys(modules).map((file) => ({
	path: toPath(file),
	file,
	title: metadata[file]?.title || toPath(file).split("/").at(-1),
}));

export const loadPage = (path) => {
	const page = pages.find((p) => p.path === path);
	return page && modules[page.file]();
};

/** pages under a folder, e.g. "ex/practice", sorted by file name */
export const pagesIn = (folder) =>
	pages.filter((p) => p.path.startsWith(folder + "/") && p.path !== folder).sort((a, b) => a.path.localeCompare(b.path));
