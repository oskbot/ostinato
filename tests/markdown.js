import test from "ava";
import fs from "node:fs";
import path from "node:path";
import * as svelte from "svelte/compiler";
import { renderMarkdown } from "../tools/md-plugin.mjs";

// markdown becomes real Svelte markup (tools/md-plugin.mjs), so a literal { or }
// (prose, code, a custom element's JSON attribute) must never reach Svelte as
// template syntax; it must come out, and render, as plain text or an intact
// attribute value.
const FIXTURE = `
Some prose with a literal { brace } right in it.

Inline code with a tag: \`<quest-list>\` and a brace: \`{ midi, gap }\`.

\`\`\`js
const chord = { root: "C", notes: [60, 64, 67] };
\`\`\`

<quest-list quests='[{"id": "a", "type": "chord", "notes": "C E G"}]' title="Try it">
<quest-item type="chord" notes="C E G">Play C major</quest-item>
</quest-list>
`;

test("braces and angle brackets come out as text, not Svelte syntax", (t) => {
	const html = renderMarkdown(FIXTURE);
	// never a bare { or } outside the one script tag we don't emit here
	t.false(/[{}]/.test(html), "every { and } is escaped to an entity");
	t.true(html.includes("&#123;") && html.includes("&#125;"));
	// the code span's <tag> is plain text (escaped by marked), not a real element
	t.true(html.includes("&lt;quest-list&gt;"));
	// the real custom element is untouched HTML, just with its braces escaped
	t.true(html.includes('<quest-list quests=\'[&#123;"id": "a", "type": "chord", "notes": "C E G"}'.replace("}", "&#125;") + "]'"));
});

test("it compiles as Svelte and the JSON attribute survives, exactly", async (t) => {
	const html = renderMarkdown(FIXTURE);
	const { js } = svelte.compile(`<script module>\n\texport const metadata = {};\n</script>\n\n${html}`, { generate: "server" });
	// inside the project (not /tmp), so Node resolves the "svelte" import the compiled code makes
	const file = path.join(process.cwd(), `.ostinato-md-test-${Date.now()}-${Math.random().toString(36).slice(2)}.mjs`);
	fs.writeFileSync(file, js.code);
	try {
		const mod = await import(`file://${file}`);
		const chunks = [];
		mod.default({ push: (s) => chunks.push(s) });
		const out = chunks.join("");
		t.true(out.includes('quests="[{&quot;id&quot;: &quot;a&quot;, &quot;type&quot;: &quot;chord&quot;, &quot;notes&quot;: &quot;C E G&quot;}]"'));
		// one real <quest-list> element (the live one), and one escaped mention in the code span
		t.is(out.match(/<quest-list[ >]/g)?.length, 1);
		t.true(out.includes("&lt;quest-list"));
	} finally {
		fs.rmSync(file, { force: true });
	}
});
