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

/** the path, in order: every lesson step */
export const PATH_SECTIONS = ["ex/intro", "ex/practice", "ex/theory"];
export const pathSteps = () => PATH_SECTIONS.flatMap(pagesIn);

/** where to pick up: the step you were on, or the one after it once it's done */
export const continueStep = (progress) => {
	const steps = pathSteps();
	const i = steps.findIndex((p) => p.path === progress?.last);
	if (i < 0) return null;
	const done = (p) => !!progress.steps?.[p.path]?.done;
	return done(steps[i]) ? steps.slice(i + 1).find((p) => !done(p)) || null : steps[i];
};

/** "Practice — the four chord loop" reads better as "The four chord loop" */
export const tidyTitle = (t = "") => t.replace(/^Practice —\s*/, "").replace(/^./, (c) => c.toUpperCase());
