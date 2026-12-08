// Regenerates the static lesson list inside src/content/ex/index.md: the
// stages and their steps are fixed at build time (kept in step with
// src/lib/content.js's STAGES), so <lesson-list> can enhance real,
// already-there markup (fresh-user state: nothing done yet) instead of
// building it from nothing in the browser, no flash and no shift. Classless,
// like every page (tests/content.js checks); lesson-list.js styles it by
// tag, and adds done marks and "up next" once it reads your progress.
// Re-run this after adding, removing or renaming a lesson step.
// Usage: node tools/gen-lesson-list.mjs
import fs from "node:fs";
import path from "node:path";
import { parseFrontmatter } from "../src/lib/md.js";

const ROOT = new URL("..", import.meta.url).pathname;
const CONTENT = path.join(ROOT, "src/content");

// kept in step with src/lib/content.js's STAGES: folder, title, about
const STAGES = [
	{ folder: "ex/intro", title: "Find your way", about: "Make a sound, read the black keys like a map, name every white key." },
	{ folder: "ex/practice", title: "First chords", about: "One hand shape, four chords, and a band to play them with." },
	{ folder: "ex/ear", title: "Hear it", about: "Tell major from minor with your eyes shut. Intervals, the bricks chords are made of." },
	{ folder: "ex/sevenths", title: "Into jazz", about: "Seventh chords, the ii–V–I, and your first swing." },
	{ title: "Standards", about: "Lead sheets, Autumn Leaves, the blues, left hand shells under a melody." },
	{ title: "Voicings", about: "Rootless voicings, voice leading, playing with a bass player." },
	{ title: "Bill Evans", about: "Waltz for Debby, Peace Piece: touch, space and reharmonisation." },
];

const tidyTitle = (t = "") => t.replace(/^Practice —\s*/, "").replace(/^./, (c) => c.toUpperCase());

const pagesIn = (folder) => {
	const dir = path.join(CONTENT, folder);
	if (!fs.existsSync(dir)) return [];
	return fs
		.readdirSync(dir)
		.filter((f) => f.endsWith(".md") || f.endsWith(".json"))
		.sort()
		.map((f) => {
			const file = path.join(dir, f);
			const slug = f.replace(/\.(md|json)$/, "");
			if (f.endsWith(".json")) {
				const lesson = JSON.parse(fs.readFileSync(file, "utf8"));
				const title = typeof lesson.title === "string" ? lesson.title : lesson.title?.en;
				return { path: `${folder}/${slug}`, title };
			}
			const { metadata } = parseFrontmatter(fs.readFileSync(file, "utf8"));
			return { path: `${folder}/${slug}`, title: metadata.title || slug };
		});
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const sections = STAGES.map((stage, n) => {
	const list = stage.folder ? pagesIn(stage.folder) : [];
	const count = list.length ? `<span data-ui data-count>0 of ${list.length}</span>` : `<span data-ui>coming</span>`;
	const head = `<h2><small>${n + 1}</small> ${esc(stage.title)} ${count}</h2>`;
	const items = list.map((p) => `\t<li><a href="/${p.path}">${esc(tidyTitle(p.title))}</a></li>`).join("\n");
	return [`<section${list.length ? "" : " data-soon"}>`, head, `<p>${esc(stage.about)}</p>`, list.length ? `<ol>\n${items}\n</ol>` : "", `</section>`].filter(Boolean).join("\n");
}).join("\n");

const file = path.join(CONTENT, "ex/index.md");
const { metadata } = parseFrontmatter(fs.readFileSync(file, "utf8"));
const fm = Object.entries(metadata)
	.map(([k, v]) => `${k}: ${typeof v === "string" ? JSON.stringify(v) : v}`)
	.join("\n");
fs.writeFileSync(file, `---\n${fm}\n---\n\n<lesson-list>\n${sections}\n</lesson-list>\n`);
console.log(`wrote ${file}`);

// progress.md shows the same total (steps done is personal, the total isn't)
const total = STAGES.filter((s) => s.folder).reduce((n, s) => n + pagesIn(s.folder).length, 0);
const pfile = path.join(CONTENT, "progress.md");
const psrc = fs.readFileSync(pfile, "utf8");
fs.writeFileSync(pfile, psrc.replace(/data-total="\d+"/, `data-total="${total}"`));
console.log(`wrote ${pfile} (total ${total})`);
