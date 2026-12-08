// Turns src/content/**/*.md into Svelte component source, the way mdsvex did:
// frontmatter becomes a module-script `metadata` export, the body becomes the
// markup. marked (a build-time-only devDependency) does the markdown; a custom
// element dropped into the markdown (<quest-list …>) passes through untouched,
// the way marked treats any other raw HTML block.
//
// Three things need care, because the output becomes real Svelte template source:
// - heading ids must match tools/../src/lib/md.js's slug(), which
//   src/routes/[...path]/+page.server.js also uses for the "on this page" rail.
// - a root-relative link (/progress) must climb from the page's own depth, the
//   way SvelteKit's resolve() already does for the chrome around it (depth 0:
//   "./progress"; two folders down: "../../progress") so a page's own links read
//   the same as the bar and menu around it; BASE_PATH never enters it. Applies
//   to a raw <a href="/…"> dropped straight into the markdown too (an example,
//   lesson-list's static list), not only a markdown [link](/…): prerendering
//   with BASE_PATH set refuses an absolute path that isn't under it.
// - literal { and } (in prose, in code, in a custom element's JSON attribute)
//   are Svelte template syntax; marked's own escaping only covers < > & " ',
//   so after marked runs we entity-escape every { and } in the result. Markup
//   decodes an entity back to the plain character for display or an attribute
//   value, so nothing looks different; it just never reaches Svelte as `{expr}`.
import { Marked } from "marked";
import { uniqueSlug } from "../src/lib/md.js";

const escapeBraces = (html) => html.replace(/[{}]/g, (c) => (c === "{" ? "&#123;" : "&#125;"));
const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// mdsvex's TOC-friendly plain text: strip link syntax and emphasis/code marks
const plain = (md) => md.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[`*_]/g, "").trim();

/** a page's path (e.g. "docs/components/sketch-pad") to its folder depth: 0 at the root */
export const depthOf = (path) => (path ? path.split("/").length - 1 : 0);

export const renderMarkdown = (body, depth = 0) => {
	const seen = new Map();
	const up = depth ? "../".repeat(depth) : "./";
	const climb = (html) => html.replace(/href="\/(?!\/)/g, `href="${up}`);
	const marked = new Marked({
		renderer: {
			heading(token) {
				const html = this.parser.parseInline(token.tokens);
				const id = uniqueSlug(plain(token.text), seen);
				return `<h${token.depth} id="${id}">${html}</h${token.depth}>\n`;
			},
			link(token) {
				const href = token.href.startsWith("/") ? up + token.href.slice(1) : token.href;
				const text = this.parser.parseInline(token.tokens);
				return `<a href="${href}"${token.title ? ` title="${token.title}"` : ""}>${text}</a>`;
			},
			// no trailing blank line inside the box: marked's own code renderer
			// adds one after the last line; token.text has none already
			code(token) {
				const cls = token.lang ? ` class="language-${token.lang.split(/\s+/)[0]}"` : "";
				return `<pre><code${cls}>${escapeHtml(token.text)}</code></pre>\n`;
			},
			// a custom element alone on its own line, open and close tag on the
			// same line (<instrument-pick></instrument-pick>), or several such
			// lines with nothing between them, read to marked as a paragraph of
			// "html" (and whitespace) tokens; a multi-line one is already a
			// block. A paragraph that opens with a custom element's tag is the
			// same usage, whatever text or nested tags it holds (an <entry-card>
			// around an <a>, say): not prose, so none of these get a <p> around
			// them.
			paragraph(token) {
				const isTag = (t) => t.type === "html" || (t.type === "text" && !t.raw.trim());
				const first = token.tokens[0];
				if (token.tokens.every(isTag) || (first?.type === "html" && /^<[a-z]+-[a-z-]+[\s>]/.test(first.raw))) return token.tokens.map((t) => t.raw).join("") + "\n";
				return `<p>${this.parser.parseInline(token.tokens)}</p>\n`;
			},
		},
	});
	// a link written as markdown ([x](/y)) went through the renderer above
	// already; a raw <a href="/y"> dropped straight into the markdown (an
	// example in the docs, lesson-list's own static list) didn't, so it
	// still needs the climb from here
	return climb(escapeBraces(marked.parse(body)));
};

export const markdownPages = () => ({
	name: "ostinato-markdown",
	enforce: "pre",
	async transform(source, id) {
		if (!id.endsWith(".md")) return;
		const { parseFrontmatter } = await import("../src/lib/md.js");
		const { metadata, body } = parseFrontmatter(source);
		const path = id
			.replace(/^.*\/src\/content\//, "")
			.replace(/\.md$/, "")
			.replace(/(^|\/)index$/, "");
		const html = renderMarkdown(body, depthOf(path));
		const code = `<script module>\n\texport const metadata = ${JSON.stringify(metadata)};\n</script>\n\n${html}`;
		return { code, map: { mappings: "" } };
	},
});
