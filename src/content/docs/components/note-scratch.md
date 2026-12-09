---
title: "<note-scratch>"
description: "Home's workspace: play, watch the notes rise, pick up your lesson or keep the phrase."
---

Home's tool, the whole band's first touch: the piano is already open, what you play rises above the keys as [falling notes](/docs/components/note-fall), and one quiet line offers to pick up your lesson (or start one) and keep the last phrase you played.

```html
<note-scratch data-slot="tool"></note-scratch>
```

No attributes: it reads [your progress](/docs/data) to say what to play next, and this opening's recording, saved on this device as you play (see [Projects and scratches](/recordings)). Screen readers hear "Recording" once, when the first note starts it, never per note.

With `?r=<id>` in the address it shows that saved recording instead, still, with Play: it plays again on the keys, in the time you played it, as demo notes, so it isn't recorded twice.

+ Sketch takes the notes since your last pause (4 s of silence), quantised to the sixteenth, and adds them as a new bar in [the sketchpad](/tools/sketchpad)'s clip (its last 8 bars, if it ran long); the phrase is also kept with the recording. When the sketch is full, it never says no: the phrase starts a new sketch, and the full one is kept with the recording, one tap away in the list.
