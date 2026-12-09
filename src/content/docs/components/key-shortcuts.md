---
title: "<key-shortcuts>"
description: "Reads src/lib/ui/shortcuts.js, writes the real accesskey/aria-keyshortcuts onto each [shortcut] element, dispatches the rest, and can list them."
---

```html
<key-shortcuts list></key-shortcuts>
<button shortcut="play">▶ Play</button>
```

A button never carries its own key: it names the action with `shortcut="play"`, and [src/lib/ui/shortcuts.js](https://github.com/radio4000/sctlib-piano/blob/main/src/lib/ui/shortcuts.js) is the one list of action → key. `<key-shortcuts>` (wherever it sits; one on the page is enough) writes the key onto every `[shortcut]` element it finds, from then on and as more appear:

- a plain letter, or `,` `.`: as `accesskey`. The browser presses it with its own modifier (Alt in Chrome on Windows and Linux, Alt+Shift in Firefox, Control+Option on a Mac); nothing else to do. Plain letters alone still only ever play the piano.
- anything else (an arrow, a Ctrl/⌘ combo): as `aria-keyshortcuts`, for screen readers, and dispatched by `<key-shortcuts>` itself on a matching keydown — it clicks the element, unless a field, a select, a range, an open dialog or popover, or anyone who already handled the key (by calling `preventDefault`) owns it instead. A Ctrl/⌘ combo still works while typing in a field, since it can't collide with what you type; a bare arrow can't, so it leaves text fields and the on-screen keyboard's own arrows alone.

`list` shows the shortcuts actually on the page right now as a `<dl>`, with the modifier for this browser, and keeps it fresh. The site's own are on [computer keys](/docs/keys).
