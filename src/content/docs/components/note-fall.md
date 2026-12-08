---
title: "<note-fall>"
description: "Notes as bars over the keys, like falling-notes piano videos: what you just played rising, or a clip falling onto the keys."
---

Bars in columns over the keys, a bar as long as the note. [Home](/) shows what you play rising from the keys; the [sketchpad](/tools/sketchpad) shows its clip falling onto them (the falling-notes button beside undo). It is a view only: it plays nothing and keeps nothing.

```html
<note-fall direction="down" notes="1/90/4.4/2/p0/0-4-60/4-4-64/8-4-67/12-4-72/16-16-48.55.64"></note-fall>
```

<note-fall direction="down" notes="1/90/4.4/2/p0/0-4-60/4-4-64/8-4-67/12-4-72/16-16-48.55.64"></note-fall>

## One input

Notes in time: `[{ midi, on, off, vel }]`, `on` and `off` in ms from the start; a note with no `off` is still held. That is how a performance is kept, in free time, as played. A [clip](/docs/clips) (on a grid) comes in through `timed(clip)` from `src/lib/music/clip.js`, quantise's way back, with tempo and swing applied, so a recording and a clip go through the same view.

## Attributes

| Attribute | |
| --- | --- |
| `direction` | `up` (default): a bar grows from its key while held, then drifts up and away. `down`: bars fall onto the keys, what's coming |
| `live` | the clock is now (`performance.now()` minus the `origin` property); without it the page sets `time` |
| `seconds` | how many seconds the height holds (5) |
| `for` | the keyboard to line up with, an id or a selector (`piano-app`, the dock). Its keys give the columns, measured again as it scrolls or changes size. When it shows no keys, the notes' own range fills the width |
| `notes` | the notes as JSON, or a clip in its link form |

Properties: `notes`, `time` (ms), `origin`. Reflects `empty`. Event: `note:select { index, note }` when a bar is tapped.

## Motion and screen readers

One transform per frame moves every bar; bars are made when they come on screen and dropped when they leave. With reduced motion nothing drifts: time stands at the end of the last note, so the view is a still trace that changes only when a note does. It is `role="img"`, labelled with the last notes played by name, in your note names; it doesn't speak by itself (the dock's bar already says what sounds).
