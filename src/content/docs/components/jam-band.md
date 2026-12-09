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
| `feel` | `rock` (default), `swing` or `house`: picks the patterns and sounds |
| `riff` | a riff from a song, as clips (`src/lib/music/riffs.js`, say `gypsy-woman`): the band plays its bass and keys note for note over its drums, instead of patterns on chords. The lit keys are the next notes of the parts you play, the chord line follows the changes inside a bar, and after a round your notes are drawn as strips in the part's roll, under the band's, with no word on timing. Its fold adds the looped bars to your sketch |
| (any) | its fold opens this band in the [sketchpad](/tools/sketchpad), every part a track (organ or piano, bass, drums), the part you play muted, the chords over the bars (`?song=` or `?jam=`) |
| `bars` | with `riff`: the bars to loop, `1 3` or `1-4` (all when left out) |
| `voice-lead` | each chord in the shape nearest the one before |
| `drums`, `bass`, `piano` | pattern ids, to choose other than the feel's |
| `notation` | how notes are written: `names`, `chord`, `staff`, `midi`; left out, it follows (and changes) the app-wide setting the dock's ⚙ has |
| `mute` | parts that stay quiet, space separated (default `piano`: that's you; with `riff`, `bass` too can be yours) |
| `open` | the band's parts shown |

Above its Play it shows what you play as [`<chord-shapes>`](/docs/components/chord-shapes): each chord of the parts you play (or, with `riff`, each shape and the bass notes), to see, hear and try first.

Reflects `playing`. Methods `start()` and `stop()`; Space plays.

## Events

`jam:end { bars, full, passed }` when it stops; `passed` is a full round with every chord found. `notes:show` on start, so the dock moves to the chords. `pattern:change { part, pattern }` when a drum step is tapped.

It's built from the [groovebox parts](/docs/components/groovebox); the patterns are data in `src/lib/music/patterns.js`.
