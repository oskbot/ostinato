---
title: "<instrument-pick>"
description: "Asks what you play on: the keys on the screen, a MIDI keyboard, or the computer keys. Opens the piano for you."
---

```html
<instrument-pick></instrument-pick>
```

<instrument-pick></instrument-pick>

The first lesson asks this, once. Until you answer, the piano at the bottom stays closed, so the first thing a new person sees is a question, not a wall of keys.

The keys on the screen are always offered first: a phone or tablet with nothing plugged in is a full way to learn here. A MIDI keyboard shows only where the browser has Web MIDI (not on iPhone or iPad); the computer keys only with a real keyboard and mouse.

Choosing opens the piano. MIDI also asks the browser for permission and opens the piano settings, where you see your keyboard arrive.

Reflects `picked` once chosen. Fires `instrument:change { instrument }` on document; kept as `ostinato:instrument` ([your data](/docs/data)).
