---
title: "<chord-view>"
description: "A chord: its name, its notes, a small keyboard, and buttons to hear it."
---

```html
<chord-view name="Dm7"></chord-view>
```

<chord-view name="Dm7"></chord-view>

`name` is a chord symbol: C, Am, G7, Fmaj7, Dm7, F#m, Bm7b5… Its buttons send `notes:play { midi, gap }`, so the dock plays it and lights the keys.
