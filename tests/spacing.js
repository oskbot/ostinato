import test from "ava";
import fs from "node:fs";
import path from "node:path";

/*
  Spacing comes from five steps in variables.css: --space-1 … --space-5
  (0.25, 0.5, 0.75, 1, 1.25rem; the root is 18px). Every padding, margin and gap,
  in a stylesheet, a component's style, a style attribute or a script, is 0, a
  keyword, a step (or minus one), or calc/max/min of steps and the named layout
  variables below. Anything else is true geometry and is listed by file and value.
*/

// layout variables a spacing may use, and what they are
const LAYOUT_VARS = {
	"--app-edge": "the shared edge of header, page and dock",
	"--frame-edge": "the edge, or the notch when wider",
	"--band-pad-x": "the page's side padding, for what reaches its edges",
	"--band-pad-bottom": "the page's bottom padding, for what reaches its edge",
	"--shell-gap": "the column gap the shell widths add up with",
	"--quest-h": "the height of the quest card",
	"--visual-offset": "half a black key, so keys line up with the strip above",
};

// true geometry: [file, value, why]
const GEOMETRY = [
	["src/lib/css/defaults.css", "var(--space-2) var(--space-4) calc(var(--dock-height) + 2rem)", "room under the dock"],
	["src/lib/css/ui.css", "calc(var(--space-3) + var(--space-2) + 1px)", "the defined card's padding and border, before it's defined"],
	["src/lib/css/ui.css", "calc(var(--space-4) + var(--space-2) + 1px)", "the defined list's margin and border, before it's defined"],
	["src/lib/css/ui.css", "2.6rem", "room for the ⋯ button"],
	["src/lib/ui/link-preview.js", "2.6rem", "room for the close button"],
	["src/lib/css/ui.css", "calc(-1 * var(--space-1)) 0 var(--space-1) 3.05rem", "lines up under the name, past the ☆"],
	["src/lib/css/ui.css", "var(--space-3) 3.4rem 0 var(--space-4)", "room for the corner button"],
	["src/routes/library/notes/+page.svelte", "var(--space-3) var(--space-3) 2.6rem", "room for the play button"],
	["src/routes/[...path]/+page.svelte", "1.6rem", "past the 1.5rem marker"],
	["src/lib/ui/note-trail.js", "clamp(4.5rem, 22vw, 9rem)", "room for the note names"],
	["src/lib/css/ui.css", "2px", "a hairline between cells"],
	["src/lib/ui/beat-tap.js", "2px", "a hairline between beats"],
	["src/lib/ui/beat-tap.js", "-1px", "centres a 2px line"],
	["src/lib/ui/beat-tap.js", "-3px", "centres a 6px dot"],
	["src/lib/ui/piano-roll.js", "1px", "a hairline between rows"],
	["src/lib/ui/piano-roll.js", "2px 0", "a hairline around the rows"],
	["src/lib/ui/piano-roll.js", "2px", "a hairline between notes"],
	["src/lib/ui/piano-roll.js", "2px 2px 2px 0", "a hairline around a note"],
	["src/lib/ui/piano-roll.js", "-1px", "overlaps a border"],
	["src/lib/ui/piano-roll.js", "2px 1px", "a hairline around a cell"],
	["src/lib/ui/sketch-pad-style.js", "0 1px", "a hairline beside the cursor"],
	["src/routes/+layout.svelte", 'top + "px"', "pins the menu where it sits"],
];

// layout variables that are spacing themselves: their definition is on the scale too
const SPACING_VARS = ["--band-pad-bottom", "--shell-gap"];

const SIDE = String.raw`(?:-(?:inline|block)(?:-start|-end)?|-top|-right|-bottom|-left)?`;
const NAME = String.raw`(?:padding|margin|gap|row-gap|column-gap)${SIDE}`;
const CAMEL = String.raw`(?:padding|margin|gap|rowGap|columnGap)(?:Inline|Block)?(?:Start|End|Top|Right|Bottom|Left)?`;
// every way a spacing gets set: a declaration (its value may start or go on on the next line),
// a quoted value in a script (`paddingTop: "3px"`), `.style.x =`, `setProperty("gap", …)`,
// Svelte's `style:gap=`, and the spacing variables' own definitions
const FINDERS = [
	[new RegExp(String.raw`(?<![\w-])${NAME}\s*:\s*([^;}{"'\x60\n]+(?:\n[^;}{"'\x60\n:]+(?=[;}\n]|$))*)`, "g"), 1],
	[new RegExp(String.raw`(?<![\w-])(?:${NAME}|${CAMEL})\s*:\s*(["'\x60])([^"'\x60\n]*)\1`, "g"), 2],
	[new RegExp(String.raw`\.style\.${CAMEL}\s*=\s*([^;\n]+)`, "g"), 1],
	[new RegExp(String.raw`\.setProperty\(\s*(["'\x60])${NAME}\1\s*,\s*([^)\n]+)\)`, "g"), 2],
	[new RegExp(String.raw`style:${NAME}\s*=\s*(?:"([^"]*)"|\{([^}]*)\})`, "g"), [1, 2]],
	[new RegExp(String.raw`(?<![\w-])(${SPACING_VARS.join("|")})\s*:\s*([^;}{\n]+)`, "g"), 2],
];
const unquote = (v) => v.trim().replace(/^(["'\x60])(.*)\1$/, "$2");

// [line, declaration, value] for each spacing set in a file's text
export function spacings(text) {
	const out = [];
	for (const [re, g] of FINDERS)
		for (const m of text.matchAll(re)) {
			const value = [g].flat().map((i) => m[i]).find((v) => v != null);
			out.push([text.slice(0, m.index).split("\n").length, m[0].replace(/\s+/g, " ").trim(), unquote(value).replace(/\s+/g, " ")]);
		}
	return out;
}
const KEYWORD = /^(0|auto|inherit|initial|unset|revert|normal)$/;

// one value is fine when it is only keywords, steps and named layout variables
export function okSpacing(value) {
	// a step becomes S<rem>, a layout variable or notch inset X; arithmetic of steps alone is
	// worked out and must land on a step; with X in it only + and - (and -1 *) are allowed
	let v = value.replace(/\s*!important\s*$/, "").trim();
	if (!v) return false;
	const onScale = (n) => [0.25, 0.5, 0.75, 1, 1.25].includes(Math.abs(n));
	const A = String.raw`(?:S-?[\d.]+|X|0(?:px)?)`;
	const layout = new RegExp(String.raw`var\((?:${Object.keys(LAYOUT_VARS).join("|")})(?:\s*,\s*${A})?\)`, "g");
	const num = (a) => (a[0] === "S" ? +a.slice(1) : 0);
	v = v.replace(/var\(--space-([1-5])\)/g, (_, k) => `S${k * 0.25}`);
	for (let prev; prev !== v; ) {
		prev = v;
		v = v
			.replace(layout, "X")
			.replace(/env\(safe-area-inset-(top|right|bottom|left)\)/g, "X")
			.replace(new RegExp(String.raw`calc\(\s*-1\s*\*\s*(${A})\s*\)`, "g"), (_, a) => (a[0] === "S" ? `S${-num(a)}` : a === "X" ? "X" : "0"))
			.replace(new RegExp(String.raw`calc\(\s*(${A}(?:\s*[+-]\s*${A})*)\s*\)`, "g"), (_, body) => {
				if (body.includes("X")) return "X";
				const sum = body.match(new RegExp(String.raw`[+-]?\s*${A}`, "g")).reduce((s, t) => s + (t.trim()[0] === "-" ? -1 : 1) * num(t.replace(/^[+-]\s*/, "")), 0);
				return sum === 0 ? "0" : onScale(sum) ? `S${sum}` : "BAD";
			})
			.replace(new RegExp(String.raw`(max|min)\(\s*(${A}(?:\s*,\s*${A})*)\s*\)`, "g"), (_, f, body) => {
				const args = body.split(/\s*,\s*/);
				if (args.includes("X")) return "X";
				return `S${Math[f](...args.map(num))}`.replace(/^S0$/, "0");
			});
	}
	return v.split(/\s+/).every((w) => w === "X" || KEYWORD.test(w) || (/^S-?[\d.]+$/.test(w) && onScale(+w.slice(1))));
}

// a script's `gap: 300` (a note gap in ms) has no length and no CSS function in it
export const notCss = (value) => !/\d(px|r?em|%|d?v[wh]|[sl]v[wh]|vmin|vmax|ch|ex|lh|cq[iwh])|\b(var|calc|env|max|min|clamp)\(/.test(value);

function files(dir, out = []) {
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) files(p, out);
		else if (/\.(css|svelte|js|html|md)$/.test(e.name)) out.push(p);
	}
	return out;
}

test("the lint tells steps from raw sizes", (t) => {
	for (const v of ["0", "auto", "var(--space-3)", "0 var(--space-1) var(--space-2) auto", "calc(-1 * var(--space-2))",
		"var(--space-4) !important", "calc(var(--space-2) + var(--space-1))", "calc(var(--space-5) - var(--space-1))", "max(var(--space-1), var(--space-2))", "calc(var(--space-4) + var(--quest-h, 0px))",
		"calc(-1 * var(--band-pad-x, var(--space-4)))", "max(0px, calc(var(--frame-edge) - env(safe-area-inset-right)))"])
		t.true(okSpacing(v), v);
	for (const v of ["0.4rem", "4px", "1em", "3vw", "12%", "2ch", "var(--unscaled)", "calc(-1 * var(--unknown))", "-var(--space-2)",
		"var(--space-6)", "var(--space-0)", "calc(var(--space-1) * 123)", "calc(var(--space-5) + var(--space-5))", "calc(var(--space-2) * 2)", "calc(var(--band-pad-x) * 2)", "calc(var(--space-1) / 3)", "max(var(--space-1), 3vw)", "calc(var(--space-1) + 1px)", "var(--band-pad-x, 1rem)", "calc(var(--size) / 2)",
		"env(safe-area-inset-top) 1px", "var(--space-1) 3px", "var(--frame-left)", "calc(-2 * 1rem)", "max(1rem, var(--space-1))"])
		t.false(okSpacing(v), v);
});

test("a timing gap in a script is not CSS, a length is", (t) => {
	for (const v of ["300, duration: 1400", "0", "ms", "Number(this.getAttribute(", "arpeggio ? 350 : 0"]) t.true(notCss(v), v);
	for (const v of ["12%", "3vw", "2ch", "0.4rem", "4px", "1em", "var(--unscaled)", "calc(1px)", "10dvh"]) t.false(notCss(v), v);
});

test("the scan finds spacing however it is written", (t) => {
	const values = (s) => spacings(s).map(([, , v]) => v);
	t.deepEqual(values("a {\n\tpadding:\n\t\t3px;\n}"), ["3px"]);
	t.deepEqual(values("a { margin: 0\n\t\t3px; }"), ["0 3px"]);
	t.deepEqual(values('el.style.setProperty("gap", "3px")'), ["3px"]);
	t.deepEqual(values("el.style.setProperty('padding-top', size)"), ["size"]);
	t.deepEqual(values('Object.assign(el.style, { paddingTop: "3px", columnGap: \'1em\' })'), ["3px", "1em"]);
	t.deepEqual(values('el.style.marginLeft = "3px";'), ["3px"]);
	t.deepEqual(values('<div style:gap="3px" style:margin-top={x}></div>'), ["3px", "x"]);
	t.deepEqual(values('<div style="padding: 3px; gap: var(--space-1)"></div>'), ["3px", "var(--space-1)"]);
	t.deepEqual(values(":root { --shell-gap: 3rem; --other: 3rem; }"), ["3rem"]);
	t.deepEqual(values("play({ gap: 300,\n\tduration: 1400 })"), ["300,"]);
	t.deepEqual(spacings("a {\n\n\tgap:\n\t\t3px;\n}")[0][0], 3);
	for (const v of ["3px", "1em", "0 3px"]) t.false(okSpacing(v), v);
});

test("spacing uses the five steps", (t) => {
	const bad = [];
	const used = new Set();
	for (const f of [...files("src"), ...files("static")]) {
		for (const [line, decl, value] of spacings(fs.readFileSync(f, "utf8"))) {
			if (okSpacing(value)) continue;
			// in a script or a doc, `gap: 300` is a note gap in ms, not CSS
			if (/\.(js|md)$/.test(f) && notCss(value)) continue;
			const g = GEOMETRY.findIndex(([gf, gv]) => gf === f && gv === value.trim());
			if (g >= 0) used.add(g);
			else bad.push(`${f}:${line} ${decl}`);
		}
	}
	t.deepEqual(bad, [], "use var(--space-1…5); true geometry goes in GEOMETRY with its reason");
	t.deepEqual(GEOMETRY.filter((_, i) => !used.has(i)).map(([f, v]) => `${f} ${v}`), [], "a geometry exception nothing uses any more");
});

test("the five steps are defined", (t) => {
	const css = fs.readFileSync("src/lib/css/variables.css", "utf8");
	["0.25rem", "0.5rem", "0.75rem", "1rem", "1.25rem"].forEach((v, i) => t.regex(css, new RegExp(`--space-${i + 1}:\\s*${v.replace(".", "\\.")};`)));
});
