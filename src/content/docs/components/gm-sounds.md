---
title: "<gm-sounds>"
description: "Every General MIDI sound by family; tap one and the dock plays with it."
---

```html
<gm-sounds family="organ"></gm-sounds>
```

<gm-sounds family="organ"></gm-sounds>

The 128 General MIDI programs and the drum kit, synthesized, no recordings. `family` shows one family only: piano, organ, brass, drums… The sound in use has `[selected]`.

Events out: `sound:select { id }`, which [`<piano-audio>`](/docs/components/piano-audio) listens for, then `notes:play` to hear it. All of them are on [the sounds page](/tools/sounds).
