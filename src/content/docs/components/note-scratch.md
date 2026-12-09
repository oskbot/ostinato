---
title: "<note-scratch>"
description: "Home is a scratch: what you play rises over the keys and is saved on this device."
---

Home's tool, the whole band's first touch: the piano is already open, and home is a scratch. Everything you play there (and on any page) is this opening's recording, saved on this device as you play, never overwritten and never deleted but by you.

```html
<note-scratch data-slot="tool"></note-scratch>
```

No attributes. Two quiet lines over the notes, each the same height from the first paint, so nothing moves as you play:

- which scratch and how much ("Scratch, 7:40 · 23 notes · 0:42"), and All scratches, to [Projects and scratches](/recordings);
- how to show your notes: falling ([`<note-fall>`](/docs/components/note-fall), rising from the keys) or the app-wide notation, names, chords, staff or MIDI ([`<note-view>`](/docs/components/note-view), the last bar of your last phrase). Picking a notation changes it everywhere; falling is home's own.

Edit in Sketchpad takes the notes since your last pause (4 s of silence), quantised to the sixteenth, adds them as a new bar in [the sketchpad](/tools/sketchpad)'s clip (its last 8 bars, if it ran long) and opens it. It never says no: when the sketch is full, the phrase starts a new sketch and the full one is kept with the recording, one tap away in the list. Each phrase taken is kept with the recording too.

Screen readers hear "Recording" once, when the first note starts it, never per note.

With `?r=<id>` in the address it shows that saved recording instead, with Play: it plays again on the keys, in the time you played it, as demo notes, so it isn't recorded twice.

The way into lessons isn't on the canvas: on home, the top bar holds it (Continue lesson, or Lessons).
