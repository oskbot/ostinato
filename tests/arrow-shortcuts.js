import test from "ava";

// piano-app.js is a custom element; give it just enough of the platform to load
globalThis.HTMLElement = class {};
globalThis.customElements ??= { define() {}, whenDefined: () => Promise.resolve(), get: () => undefined };
const { arrowDecision } = await import("../src/lib/piano/components/piano-app.js");

// a minimal stand-in for the keydown target: closest() like a real element
function el(tag, { closestMatch = null } = {}) {
	return {
		tag,
		closest(sel) {
			return closestMatch && sel.includes(closestMatch) ? el(closestMatch) : null;
		},
	};
}
const key = (k, extra = {}) => ({ key: k, target: el("div"), defaultPrevented: false, ...extra });

test("\u2190 / \u2192 shift the octave", (t) => {
	t.deepEqual(arrowDecision(key("ArrowLeft"), null, false), { shift: -1 });
	t.deepEqual(arrowDecision(key("ArrowRight"), null, false), { shift: 1 });
});

test("\u21e7\u2191 / \u21e7\u2193 transpose a half step", (t) => {
	t.deepEqual(arrowDecision(key("ArrowUp", { shiftKey: true }), null, false), { transpose: 1 });
	t.deepEqual(arrowDecision(key("ArrowDown", { shiftKey: true }), null, false), { transpose: -1 });
});

test("plain \u2191 / \u2193 are left for the page to scroll", (t) => {
	t.is(arrowDecision(key("ArrowUp"), null, false), null);
	t.is(arrowDecision(key("ArrowDown"), null, false), null);
});

test("other keys and modifier combos do nothing", (t) => {
	t.is(arrowDecision(key("a"), null, false), null);
	t.is(arrowDecision(key("ArrowLeft", { ctrlKey: true }), null, false), null);
	t.is(arrowDecision(key("ArrowLeft", { metaKey: true }), null, false), null);
	t.is(arrowDecision(key("ArrowLeft", { altKey: true }), null, false), null);
});

test("the focused keyboard keeps its own arrows", (t) => {
	const target = el("piano-note");
	const $layout = { contains: (n) => n === target };
	t.is(arrowDecision({ key: "ArrowLeft", target }, $layout, false), null);
});

test("a field, a select, a range or a radio keep their arrows", (t) => {
	for (const tag of ["input", "textarea", "select"]) {
		t.is(arrowDecision(key("ArrowLeft", { target: el("div", { closestMatch: tag }) }), null, false), null, tag);
	}
});

test("an open dialog or popover keeps every arrow for itself", (t) => {
	t.is(arrowDecision(key("ArrowLeft"), null, true), null);
});

test("anyone who already handled the key (tone-shift, a selected piano-roll note) is left alone", (t) => {
	t.is(arrowDecision(key("ArrowLeft", { defaultPrevented: true }), null, false), null);
});
