---
title: "<key-shortcuts>"
description: "Keyboard shortcuts written once, on the button they press, with aria-keyshortcuts."
---

```html
<key-shortcuts></key-shortcuts>
<button aria-keyshortcuts="Space">▶ Play</button>
```

Any button or link with `aria-keyshortcuts` ("ArrowRight", "?", "Shift+R", "Control+K", "Space") is pressed when you type that key. Screen readers announce the same attribute, so the shortcut lives in one place.

It stays out of the way: not while you type in a field, not for a key something else already took, not for hidden or disabled buttons, not Space or Enter on a focused button, and Escape closes an open menu or card first. The first match wins. One or many on a page; keys are handled once.

`list` shows the page's shortcuts as a `<dl>`, kept fresh. Event out: `shortcut { key, target }` on the element, before its click. The site's own are on [computer keys](/docs/keys).
