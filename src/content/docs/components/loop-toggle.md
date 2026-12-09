---
title: "<loop-toggle>"
description: "↻ beside a Play: every playable sound can loop."
---

The one loop control, beside every Play for a sound: a 44px ↻ named "Loop: A minor". Pressed, the keys at the bottom repeat the sound at the bar's tempo, and it is lit while that runs. It stops from here, from the bar's stop, or when another sound takes the loop over.

```html
<loop-toggle notes="57 60 64" gap="0" label="A minor"></loop-toggle>
```

Attributes: `notes` (midi numbers), `gap` (ms between notes, 0 together), `duration` (ms each, default 1400), `label` (what loops: its name and the bar's stop). Reflects `on`. It sends `notes:play` with `loop: true` and `label`, and `notes:stop`; it listens for `loop:start` and `loop:stop` from [`<piano-app>`](/docs/components/piano-app).

Where: [`<chord-view>`](/docs/components/chord-view) beside Hear it, every playable [`<key-map>`](/docs/components/key-map) in its top-right corner (over the keys, so the picture is no taller; `loop="off"` when its page has its own), and the note and interval pages beside their Play buttons. Cards loop from their ⋯ menu. A tap that just plays, like a key press, has none.
