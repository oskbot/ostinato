// Regenerates the static lesson list inside src/content/ex/index.md: the
// stages and their steps are fixed at build time (from src/lib/stages.js,
// the same list the app uses; tests/content.js checks they agree), so <lesson-list> can enhance real,
// already-there markup (fresh-user state: nothing done yet) instead of
// building it from nothing in the browser, no flash and no shift. Classless,
// like every page (tests/content.js checks); lesson-list.js styles it by
// tag, and adds done marks and "up next" once it reads your progress.
// Re-run this after adding, removing or renaming a lesson step.
// Usage: node tools/gen-lesson-list.mjs
import fs from "node:fs";
import path from "node:path";
import { parseFrontmatter } from "../src/lib/md.js";
import { STAGES } from "../src/lib/stages.js";

const ROOT = new URL("..", import.meta.url).pathname;
const CONTENT = path.join(ROOT, "src/content");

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
			// due: a step that waits a day (wait) after another is done (the day after you learned it, without help)
			return { path: `${folder}/${slug}`, title: metadata.title || slug, due: metadata.due, wait: metadata.wait };
		});
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const sections = STAGES.map((stage, n) => {
	const list = stage.folder ? pagesIn(stage.folder) : [];
	const count = list.length ? `<span data-ui data-count>0 of ${list.length}</span>` : `<span data-ui>coming</span>`;
	const head = `<h2><small>${n + 1}</small> ${esc(stage.title)} ${count}</h2>`;
	const items = list.map((p) => `\t<li><a href="/${p.path}"${p.due ? ` data-due="${esc(p.due)}" data-wait="${Number(p.wait) || 1}"` : ""}>${esc(tidyTitle(p.title))}</a></li>`).join("\n");
	return [`<section${list.length ? "" : " data-soon"}>`, head, `<p>${esc(stage.about)}</p>`, list.length ? `<ol>\n${items}\n</ol>` : "", `</section>`].filter(Boolean).join("\n");
}).join("\n");

const file = path.join(CONTENT, "ex/index.md");
const { metadata } = parseFrontmatter(fs.readFileSync(file, "utf8"));
const fm = Object.entries(metadata)
	.map(([k, v]) => `${k}: ${typeof v === "string" ? JSON.stringify(v) : v}`)
	.join("\n");
fs.writeFileSync(file, `---\n${fm}\n---\n\n<lesson-list>\n${sections}\n</lesson-list>\n`);
console.log(`wrote ${file}`);

// /progress shows the same <lesson-list>, so Start over's "Clear lessons" can
// sit right under it instead of a bare count; only the <lesson-list>…</lesson-list>
// block is rewritten, the rest of the page (found, the clears) is its own.
const pfile = path.join(CONTENT, "progress.md");
const psrc = fs.readFileSync(pfile, "utf8");
fs.writeFileSync(pfile, psrc.replace(/<lesson-list>[\s\S]*<\/lesson-list>/, `<lesson-list>\n${sections}\n</lesson-list>`));
console.log(`wrote ${pfile}`);
