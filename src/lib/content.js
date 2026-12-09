// Every page lives in src/content; its path is its url.
// src/content/ex/practice/005-four-chord-loop.md -> /ex/practice/005-four-chord-loop
import { DEFAULT } from "./i18n/index.js";
import { parseFrontmatter } from "./md.js";
const modules = import.meta.glob("/src/content/**/*.md");
// ?raw loads the file as text, so pulling just the frontmatter stays cheap
const raw = import.meta.glob("/src/content/**/*.md", { eager: true, query: "?raw", import: "default" });
const metadata = Object.fromEntries(Object.entries(raw).map(([file, text]) => [file, parseFrontmatter(text).metadata]));

const toPath = (file) => file.replace(/^\/src\/content\//, "").replace(/\.md$/, "").replace(/(^|\/)index$/, "");

export const pages = Object.keys(modules).map((file) => ({
	path: toPath(file),
	file,
	title: metadata[file]?.title || toPath(file).split("/").at(-1),
	description: metadata[file]?.description || "",
}));

/** a page's title in a language */
export const titleIn = (page, lang = DEFAULT) => page?.title || "";

/** a markdown page as { default, metadata } */
export const loadPage = async (path) => {
	const page = pages.find((p) => p.path === path);
	if (!page) return null;
	return modules[page.file]();
};

/** pages under a folder, e.g. "ex/practice", sorted by file name */
export const pagesIn = (folder) =>
	pages.filter((p) => p.path.startsWith(folder + "/") && p.path !== folder).sort((a, b) => a.path.localeCompare(b.path));

/** the path, in order. Stages without a folder yet are where it's going. */
export const STAGES = [
	// a song first, so a newcomer can start from it: the path runs back from the music
	{ folder: "ex/songs", title: "Songs", about: "Start from a song and work back. Gypsy Woman's organ riff, over a house beat." },
	{ folder: "ex/intro", title: "Find your way", about: "Make a sound, read the black keys like a map, name every white key." },
	{ folder: "ex/practice", title: "First chords", about: "One hand shape, four chords, and a band to play them with." },
	{ folder: "ex/studio", title: "Build a groove", about: "Loop a bass line you play, layer chords on it, add drums, keep it: your first track, start to end." },
	{ folder: "ex/ear", title: "Hear it", about: "Tell major from minor with your eyes shut. Intervals, the bricks chords are made of." },
	{ folder: "ex/sevenths", title: "Into jazz", about: "Seventh chords, the ii–V–I, and your first swing." },
	{ title: "Standards", about: "Lead sheets, Autumn Leaves, the blues, left hand shells under a melody." },
	{ title: "Voicings", about: "Rootless voicings, voice leading, playing with a bass player." },
	{ title: "Bill Evans", about: "Waltz for Debby, Peace Piece: touch, space and reharmonisation." },
];
export const PATH_SECTIONS = STAGES.filter((s) => s.folder).map((s) => s.folder);
export const stageOf = (path) => STAGES.find((s) => s.folder && path.startsWith(s.folder + "/"));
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

/** lessons and pages to search: English ones, each with where it sits in the path */
export const searchDocs = pages
	.filter((p) => p.path && !/^(de|fr)\//.test(p.path))
	.map((p) => {
		const stage = stageOf(p.path);
		return { type: stage ? "lesson" : "page", title: tidyTitle(p.title), sub: stage?.title || p.description || "", href: "/" + p.path, text: [p.description, p.path.split("/").join(" ")].join(" ") };
	});
