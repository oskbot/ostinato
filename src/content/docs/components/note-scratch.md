---
title: "<note-scratch>"
description: "Home's workspace: play, watch the notes rise, pick up your lesson or keep the phrase."
---

Home's tool, the whole band's first touch: the piano is already open, what you play rises above the keys as [falling notes](/docs/components/note-fall), and one quiet line offers to pick up your lesson (or start one) and keep the last phrase you played.

```html
<note-scratch data-slot="tool"></note-scratch>
```

No attributes: it reads [your progress](/docs/data) to say what to play next, and this session's recording to know what to keep.

+ Sketch takes the notes since your last pause (4 s of silence), quantised to the sixteenth, and adds them as a new bar in [the sketchpad](/tools/sketchpad)'s clip (its last 8 bars, if it ran long); a bar that would make the sketch too long is not added, and it says so.
