---
title: "<scratch-loop>"
description: "Home's ↻: loop a phrase of the scratch at once, keep it, share it."
---

On [home](/docs/components/note-scratch), beside the view button, once the scratch has a note of yours. A tap loops the last phrase you played (your own notes; a 4 s silence ends a phrase) at once on the shared transport, and keeps it in the recording, track 1's `clips` (see [your data](/docs/data)).

- **Off the click** (as most playing at home is), the loop is the phrase as you played it: free timing, from its first onset to the end of its last note. The tempo is set so the loop is whole beats, and every note sounds at its own time. The grid version is kept beside it.
- **On the click**, the notes snap to the click's own grid, sixteenths from its downbeat, and that is what loops.

The take itself is never touched: the loop keeps `from` and `to` (ms into it). Tapped while it loops, ↻ opens a popover: Start and End a note earlier or later, Loop the last phrase, Share. Share gives a [Sketchpad](/tools/sketchpad) link of the loop on its grid (`#1/…`), so it opens and plays on any device; a loop too long for a link (about 2000 characters) says so in words, and no link is handed out. Stopping is the piano bar's: its stop, named by the scratch, "Stop loop: 10:46 AM" (or the scratch's name) (`loop:on { label }` / `loop:off`); `notes:stop` stops it. After a reload the kept loop plays again on the first tap. Reflects `playing`.

```html
<scratch-loop></scratch-loop>
```
