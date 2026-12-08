// Turns src/content/**/*.md into Svelte component source, the way mdsvex did:
// frontmatter becomes a module-script `metadata` export, the body becomes the
// markup. marked (a build-time-only devDependency) does the markdown; a custom
// element dropped into the markdown (<quest-list …>) passes through untouched,
// the way marked treats any other raw HTML block.
//
// Two things need care, because the output becomes real Svelte template source:
// - heading ids must match tools/../src/lib/md.js's slug(), which
//   src/routes/[...path]/+page.server.js also uses for the "on this page" rail.
// - literal { and } (in prose, in code, in a custom element's JSON attribute)
//   are Svelte template syntax; marked's own escaping only covers < > & " ',
//   so after marked runs we entity-escape every { and } in the result. Markup
//   decodes an entity back to the plain character for display or an attribute
//   value, so nothing looks different; it just never reaches Svelte as `{expr}`.
import { Marked } from "marked";
import { uniqueSlug } from "../src/lib/md.js";

const escapeBraces = (html) => html.replace(/[{}]/g, (c) => (c === "{" ? "&#123;" : "&#125;"));

// mdsvex's TOC-friendly plain text: strip link syntax and emphasis/code marks
const plain = (md) => md.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[`*_]/g, "").trim();

export const renderMarkdown = (body, base = "") => {
	const seen = new Map();
	const marked = new Marked({
		renderer: {
			heading(token) {
				const html = this.parser.parseInline(token.tokens);
				const id = uniqueSlug(plain(token.text), seen);
				return `<h${token.depth} id="${id}">${html}</h${token.depth}>\n`;
			},
			link(token) {
				const href = token.href.startsWith("/") ? base + token.href : token.href;
				const text = this.parser.parseInline(token.tokens);
				return `<a href="${href}"${token.title ? ` title="${token.title}"` : ""}>${text}</a>`;
			},
		},
	});
	return escapeBraces(marked.parse(body));
};

export const markdownPages = ({ base = "" } = {}) => ({
	name: "ostinato-markdown",
	enforce: "pre",
	async transform(source, id) {
		if (!id.endsWith(".md")) return;
		const { parseFrontmatter } = await import("../src/lib/md.js");
		const { metadata, body } = parseFrontmatter(source);
		const html = renderMarkdown(body, base);
		const code = `<script module>\n\texport const metadata = ${JSON.stringify(metadata)};\n</script>\n\n${html}`;
		return { code, map: { mappings: "" } };
	},
});
