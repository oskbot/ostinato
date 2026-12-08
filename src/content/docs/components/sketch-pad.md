---
title: "<sketch-pad>"
description: "Record a few bars from the keys, fix them by touch, play them back and share them as a link."
---

The [sketchpad](/tools/sketchpad): one tap records what you play in the dock, after a bar of four clicks; one tap stops. What you played shows as a piano roll, where a tap adds a note, a drag moves one and a drag on its right edge makes it longer. Play loops it. Share sends a link with the notes in it.

```html
<sketch-pad clip="1/90/4.4/4/p0/0-16-57.60.64/16-16-53.57.60/32-16-48.52.55/48-16-55.59.62"></sketch-pad>
```

<sketch-pad clip="1/90/4.4/4/p0/0-16-57.60.64/16-16-53.57.60/32-16-48.52.55/48-16-55.59.62" share-to="../../tools/sketchpad"></sketch-pad>

It records whatever sends `noteon` and `noteoff` on the page: the keys on screen, computer keys, a MIDI keyboard, or another instrument in the dock, with each note's velocity. It never listens to a keyboard by name. Notes the page plays itself (`demo`) are not recorded. It records on the dock's sound: a GM program, the drum kit, or one of our own synths by name (played back as its GM program).

A link with several clips opens its first one; the others, and options this version doesn't know, go back out untouched when you change it.

## Attributes

| Attribute | |
| --- | --- |
| `clip` | a clip in its link form (see [clips and links](/docs/clips)) |
| `link` | read the clip from the page's address, and keep the address up to date as it changes: the address is always the link |
| `bpm` | tempo of a new recording (90) |
| `share-to` | without `link`: the page a shared link opens (`/tools/sketchpad`) |

Reflects `counting` (the count-in), `recording`, `playing`, `empty`, and `fresh` (opened from a link and not changed or played yet). Record is the main button on an empty pad and while it records; otherwise Play is. A link never plays by itself.

## Events

`clip:change { clip, text }` on every change: the clip, and its link text.

Listens on document for `clip:add`: notes from elsewhere join the clip. `{ midi: [57, 60, 64] }` is a chord held for a bar; `{ notes: [{ midi, step, len, vel }] }` are timed from step 0. `at: "end"` (the default) puts them in a new bar after the last note, `at: "selected"` in the selected note's bar. Undo takes them back out.

## The tools

Under the buttons, one line says what to do now. Then one row: the tempo (− and + in steps of 5), or, while a note is selected, its tools in that place (shorter, longer, delete); on the right the view switch, undo and the list of notes. The switch shows the same clip as [falling notes](/docs/components/note-fall) in the roll's place (it reflects `view="fall"`): played back, the notes fall onto the keys of the dock; while recording, what you play rises from them. The roll shows the whole clip: when every key won't fit, only the keys that play (and one above and below), with a dashed line where keys are left out.

## Recording

The tempo is the only clock. A bar of clicks counts in; then a soft click on each beat. Notes go to the nearest sixteenth; a note shorter than a sixteenth (a grace note) keeps a sixteenth of its own where it began, so it sits before the note it leads into instead of on top of it. Recording stops itself at 8 bars. Stopping just after a barline, with nothing played in the new bar, leaves that bar out. The count-in is seen as well as heard (a big number, still with reduced motion), and screen readers hear it once. Silent keys mutes your keys, not the clicks or playback.

## Editing without a pointer

Each note in the roll is a button. On a focused note: ↑ ↓ change its pitch (Shift: an octave), ← → move it, Shift+← → change its length, Delete removes it, Escape lets go. Ctrl+Z (⌘Z) undoes. Letter keys always play the piano. Under the roll, "Notes as a list" has every note with buttons to change it, for screen readers and anyone who prefers a list.

## Parts

Plays on the [GM sounds](/docs/components/piano-audio) through `src/lib/band/sounds.js`, like the band. The roll is [`<piano-roll edit>`](/docs/components/groovebox); the data is a clip from `src/lib/music/clip.js`.
