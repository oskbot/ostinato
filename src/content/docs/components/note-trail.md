---
title: "<note-trail>"
description: "What you just played, written large, and what came before trailing off: the chord now, or a staff that scrolls."
---

A view for playing: what you just played, large, with what came before trailing off behind it. Like [`<note-fall>`](/docs/components/note-fall), it plays nothing and stores nothing.

```html
<note-trail view="chord" live></note-trail>
```

- `view="chord"`: the chord sounding now (notes held together; an arpeggio held down becomes its chord), or its notes when they make no chord, big and centred; the few before it smaller, to its left, fading.
- `view="staff"`: a staff across the width, a clef at its left; each note a head at its time, now at the centre, earlier ones scrolling left. Free time, so heads only, no note values.

Input: `.notes = [{ midi, on, off? }]` (ms, no `off` while held). `live` runs the clock from `.origin`; without it the page sets `.time`, a replay's playhead. `seconds` is how much time the staff's width holds (default 3.5). Reduced motion: nothing scrolls; time stands at the last note. Screen readers: `role="img"`, labelled with the last few moments, as `<note-fall>` is.

On [home](/docs/components/note-scratch) it draws the Chords and Staff views; Names and MIDI are `<note-fall labels="names|midi">`, each note's name over its key.
