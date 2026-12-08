---
title: "<favourites-list>"
description: "Everything you kept, newest first, with ▶ and a page to open."
---

[Your favourites](/favourites): every chord, scale, interval or set of notes you kept, newest first, as an [`<entry-card>`](/docs/components/entry-card) with a ✕ to drop it.

```html
<favourites-list></favourites-list>
```

No attributes or events: it reads and writes [your favourites](/docs/data), kept on this device. Starts with the fresh-visitor text ("Nothing kept yet"), the same CSS shows before its script runs (`favourites-list:not(:defined)`), so there's nothing to flash in.
