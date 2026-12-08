---
title: "<jam-band>"
description: "A small band that loops your chords: drums, bass and piano you can see into, with feedback on what you played."
---

A backing band that loops a chord progression. You play along on the dock; it lights the chord now and next, and when you stop it tells you how it went. Open "The band" to see each part as data: drums on a step grid you can edit, bass and piano as a piano roll and as notes.

```html
<jam-band chords='["Am","F","C","G"]' bpm="70"></jam-band>
<jam-band chords='["Dm7","G7","Cmaj7","Cmaj7"]' feel="swing" voice-lead></jam-band>
```

<jam-band chords='["Am","F","C","G"]' bpm="70"></jam-band>

## Attributes

| Attribute | |
| --- | --- |
| `chords` | JSON list of chord symbols, one bar each |
| `bpm`, `beats` | tempo, and beats in a bar (4) |
| `feel` | `rock` (default) or `swing`: picks the patterns and sounds |
| `voice-lead` | each chord in the shape nearest the one before |
| `drums`, `bass`, `piano` | pattern ids, to choose other than the feel's |
| `notation` | how notes are written: `names`, `chord`, `staff`, `midi`; left out, it follows (and changes) the app-wide setting the dock's ⚙ has |
| `mute` | parts that stay quiet, space separated (default `piano`: that's you) |
| `open` | the band's parts shown |

Reflects `playing`. Methods `start()` and `stop()`; Space plays.

## Events

`jam:end { bars, full, passed }` when it stops; `passed` is a full round with every chord found. `notes:show` on start, so the dock moves to the chords. `pattern:change { part, pattern }` when a drum step is tapped.

It's built from the [groovebox parts](/docs/components/groovebox); the patterns are data in `src/lib/music/patterns.js`.
