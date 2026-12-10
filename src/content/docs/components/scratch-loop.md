---
title: "<scratch-loop>"
description: "Home's ↻: loop a phrase of the scratch at once, keep it, share it."
---

In the site's top bar, in its loop slot, while [home](/docs/components/note-scratch) (or a studio step with it) is on the page, once the scratch has a phrase of yours (3 notes). While it loops, its popover starts with Stop loop (the piano bar has no stop of its own on this site; the top bar's loop slot is the stop for any loop).

On home (`<note-scratch flow>`) it answers by itself: play a phrase and stop, and after 1.2 s of quiet it loops that phrase (3 notes or more, over 0.6 s to 12 s; not while the band or a lesson keeps the clock). A pass you play in becomes a layer; back-to-back passes are one solo, the latest pass replacing the layer it started, and after a pass you sat out the next one adds a layer. Two passes you sit out (5 s or more) and it lets go. A strip over the canvas shows the loop's span, its playhead and its layers stacked, its length ("2 bars · 1 layer") and Undo for the last layer; the button is then only the stop, and a phrase it stopped on isn't answered again.

In a lesson (a scratch without `flow`) a tap loops the last phrase you played (your own notes; a 4 s silence ends a phrase) at once on the shared transport, and keeps it in the recording, track 1's `clips` (see [your data](/docs/data)).

- **Off the click** (as most playing at home is), the loop is the phrase as you played it: free timing, from its first onset to the end of its last note. The tempo is set so the loop is whole beats, and every note sounds at its own time. The grid version is kept beside it.
- **On the click**, the notes snap to the click's own grid, sixteenths from its downbeat, and that is what loops.

The take itself is never touched: the loop keeps `from` and `to` (ms into it). Tapped while it loops, ↻ opens a popover: Start and End a note earlier or later, As played / Edited (once it was edited in the Sketchpad: both kept, this picks which plays), Record a layer, the layers, Loop the last phrase, Share (opening Share the link, Save as MIDI, Save as audio, as the Sketchpad's share does).

**Record a layer**: one pass of the loop from now; what you play over it becomes a layer, its own track (`role: "layer"`, one clip `{ kind: "layer", of: <loop id>, from, len, play, free, grid }`, a cut of the take, which stays whole), folded onto the loop where you played it, and it plays with the loop at once, the same timing rule as the loop's (free, or the click's grid). ↻ wears a red ring while it records. Each layer is listed with ✕ to drop it, Undo for a few seconds. The link carries the loop and each layer as clips; the Sketchpad plays them all together.

**Save as MIDI** downloads a type-1 Standard MIDI File named after the scratch (`src/lib/music/midi-file.js`, no dependencies): track 0 the name, tempo and time signature, then a track per track, the loop and each layer, its program and its notes on its own channel. A free loop is written at its real times on the recording's tempo there (480 ticks a beat); a click loop on its grid.

 Share gives a [Sketchpad](/tools/sketchpad) link of the loop on its grid (`#1/…`), so it opens and plays on any device; a loop too long for a link (about 2000 characters) says so in words, and no link is handed out. Stopping is the piano bar's: its stop, named by the scratch, "Stop loop: 10:46 AM" (or the scratch's name) (`loop:on { label }` / `loop:off`); `notes:stop` stops it. After a reload the kept loop plays again on the first tap. Reflects `playing`.

```html
<scratch-loop></scratch-loop>
```

**Save as audio** renders the same tracks as Save as MIDI offline (`src/lib/audio/render.js`): an OfflineAudioContext at 44.1 kHz, stereo, through the same instruments (`band/sounds.js`), the same effects as the keys at their current settings (the reverb, through `audio/fx-bus.js`), the same main gain and limiter, one pass plus 2 s for the reverb, written as a 16-bit WAV named after the scratch. Muted layers are left out.
