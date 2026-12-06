---
title: "<link-preview>"
description: "Wikipedia-style cards for links in running text: a page's title, its keys and a line about it."
---

```html
<link-preview></link-preview>
```

One per page, anywhere. Hover a link with a mouse, or tap it on a phone, and a card shows where it goes without leaving. On touch the first tap previews; the card's link opens the page. Try [E minor](/library/chords/Em).

It reads the linked page itself (same site only):

| From | Shown as |
| --- | --- |
| `<meta property="og:title">`, else the first h1 | the title |
| `<meta name="description">`, else the first paragraph | the line |
| `<meta name="ostinato:notes" content="E G B">` | keys, with [`<key-map>`](/docs/components/key-map) |

`links` is a CSS selector for which links preview (default: links in running text, not in menus or cards). Events out: `preview:open { href }`, and `notes:play` from the card's keys.
