/*
  The one list of keyboard shortcuts on the site, by action id. An element
  doesn't carry a key itself: it names the action (shortcut="search"), and
  <key-shortcuts> (key-shortcuts.js) looks the key up here and writes it onto
  the element as accesskey (a plain letter or , . : the browser's own
  modifier+letter mechanism) and/or aria-keyshortcuts (arrows, Ctrl+K: no
  native mechanism, so <key-shortcuts> dispatches those itself). That way
  the key lives in one place, and screen readers, the Shortcuts list and the
  dispatcher all read the one fact that ends up on the DOM.

  A combo is what aria-keyshortcuts already uses: "Shift+ArrowUp",
  "Control+K", a bare letter or , . for an accesskey. List two equivalent
  ways in (want Ctrl or ⌘? both) as two combos for the one action.
*/
export const SHORTCUTS = {
	"keys-fold": ["h"],
	"settings-open": ["s"],
	"tempo-open": ["t"],
	play: ["p"],
	"lesson-next": ["n"],
	search: ["k", "Control+K", "Meta+K"],
	menu: ["m"],
	"octave-down": [",", "ArrowLeft"],
	"octave-up": [".", "ArrowRight"],
	"transpose-up": ["Shift+ArrowUp"],
	"transpose-down": ["Shift+ArrowDown"],
	undo: ["Control+Z", "Meta+Z"],
};
/* a plain letter or , . presses as a native accesskey; anything else (an arrow, a Ctrl/Meta combo) needs dispatching */
export const isAccesskey = (combo) => /^[a-z,.]$/i.test(combo);
