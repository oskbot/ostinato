---
title: "<key-map>"
description: "A picture of a few piano keys with notes marked, to show a chord or a hand shape. Tap to hear it."
---

Some piano keys with notes marked: for showing, not playing. Tap it to hear them on the dock.

```html
<key-map notes="A C E" marks="root 3rd 5th"></key-map>
<key-map notes="G B D F" marks="1 3 5 ♭7" play="notes"></key-map>
<key-map notes="C E G" view="text"></key-map>
```

<key-map notes="A C E" marks="root 3rd 5th"></key-map>
<key-map notes="G B D F" marks="1 3 5 ♭7" play="notes"></key-map>
<key-map notes="C E G" view="text"></key-map>

| Attribute | |
| --- | --- |
| `notes` | names, low to high; each is the next key up with that name, so "G B D F" climbs. A midi number is that exact key: `52 55 60` |
| `marks` | a word under each marked key; `_` leaves one blank |
| `from` | the first key drawn (default the C at or below the first note) |
| `octaves` | how many to draw (default what the notes need) |
| `labels` | white keys named: `marked` (default), `all`, `none` |
| `view` | `keys` (drawn), `text` (the same, as text you can copy), `names` (just the notes) |
| `play` | `chord` (default), `notes` one by one, `none` |
| `caption` | a name above the keys |
| `compact` | smaller keys, for shapes side by side ([`<chord-shapes>`](/docs/components/chord-shapes)) |

Event out: `notes:play { midi, gap }` on tap. Lessons use it instead of ASCII drawings.
