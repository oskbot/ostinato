---
title: "<key-shortcuts>"
description: "Lists the page's shortcuts: the browser's own accesskeys, so letters stay free to play."
---

```html
<key-shortcuts list></key-shortcuts>
<button accesskey="p">▶ Play</button>
```

Shortcuts are plain HTML `accesskey`. The browser presses the button when you hold its modifier and the letter: Alt in Chrome on Windows and Linux, Alt+Shift in Firefox, Control+Option on a Mac. Plain letters only ever play the piano, so the two never clash. Screen readers announce accesskeys too.

`list` shows the shortcuts on the page as a `<dl>`, with the modifier for this browser, and keeps it fresh. A shortcut of the page's own, given in `aria-keyshortcuts="Control+K Meta+K"` on the same element, shows beside it as Ctrl+K (⌘K on a Mac). The site's own are on [computer keys](/docs/keys).
