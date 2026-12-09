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

A link with several clips is a project of tracks, one clip each. The Track button in the row shows what the track you edit sounds like ("Piano", "Bass", "Drums"), and opens the tracks: pick the one to edit (the others play along, drawn hollow and dashed in the roll), mute one (kept and shown, not heard: an `m` on its clip in the link), remove one, add one, and choose the edited track's sound (a GM program, or the drum kit). With `link` (the tool), the dock takes the sound of the track you edit: picking a track sets it, changing the sound in the dock changes the track (saved with the project), so the keys sound like the track and record into it. The dock's Instrument says whose it is ("Instrument: Bass"), and leaving the page gives the dock back to your own piano setting. Record records into the track you edit while the others play along, keeping its sound. Undo steps back across tracks. Options this version doesn't know go back out untouched. A drum track's rows are the kit's pads by name (Kick, Snare, Closed hat…), and its Track button shows a drum.

With `?song=<riff>&bars=1+3` or `?jam=Am.F.C.G&feel=rock` (a lesson's band: "Open in the Sketchpad") it opens the band's music as tracks, built from the same data `<jam-band>` plays (`src/lib/music/projects.js`): organ or piano, bass and drums, the chords over the bars in a row at the top of the roll, and the part the lesson leaves you (`mute=bass`) muted, so you play it. Built in until you change something: the first change makes it yours, a project in Projects and scratches named like a scratch ("Gypsy Woman, 11:40 AM"), and the address becomes its `?r=`.

With `?r=<id>` (the top bar's Project, or a row in [Projects and scratches](/recordings)) it opens that scratch as a project: its newest loop and that loop's layers, a track each, or with no loop yet the last phrase you played. Edits are saved back into the same clips, as an edited version beside the one as played (`edited`, and `use: "edited"`); the take is never touched. On home, ↻ then plays the edited version, and its popover switches between As played and Edited, both kept until a new edit replaces the edited one. Share opens three ways out: the link; Save as MIDI, a type-1 file with a track per clip on the sketch's tempo and metre; Save as audio, the same tracks rendered offline through the same sounds and reverb into a WAV (muted tracks left out).

## Attributes

| Attribute | |
| --- | --- |
| `clip` | a clip in its link form (see [clips and links](/docs/clips)) |
| `link` | read the clip from the page's address, and keep the address up to date as it changes: the address is always the link |
| `bpm` | tempo of a new recording (the bar's tempo) |
| `share-to` | without `link`: the page a shared link opens (`/tools/sketchpad`) |

Reflects `counting` (the count-in), `recording`, `playing`, `empty`, and `fresh` (opened from a link and not changed or played yet). Record is the main button on an empty pad and while it records; otherwise Play is. A link never plays by itself.

## Events

`clip:change { clip, text }` on every change: the clip, and its link text.

Listens on document for `clip:add`: notes from elsewhere join the clip. `{ midi: [57, 60, 64] }` is a chord held for a bar; `{ notes: [{ midi, step, len, vel }] }` are timed from step 0. `at: "end"` (the default) puts them in a new bar after the last note, `at: "selected"` in the selected note's bar. Undo takes them back out.

## The tools

Everything sits in one row of 44 px icon buttons above the music, never wider than it needs: Play, Record and Share, or, while a note is selected, its tools in the place of Record and Share (shorter, longer, delete); on the right, undo and the view. What to do now is one short line over the foot of the music, there only while it says something: news (copied, undone) goes after 5 s, and it grows to the right, so nothing moves.

There is one tempo, the [bar's](/docs/components/piano-app): a sketch sets it when it loads (and when you undo), and changing it in the bar changes the sketch. A new sketch takes the bar's tempo.

Choose the piano roll, a note list or [falling notes](/docs/components/note-fall): three views of the same clip, in the same space. In Falling notes the notes fall onto the dock's keys during playback and rise from them during recording. The roll shows the whole clip: when every key won't fit, only the keys that play (and one above and below), with a dashed line where keys are left out.

## Recording

The tempo is the only clock. A bar of clicks counts in; then a soft click on each beat. Notes go to the nearest sixteenth; a note shorter than a sixteenth (a grace note) keeps a sixteenth of its own where it began, so it sits before the note it leads into instead of on top of it. Recording stops itself at 8 bars. Stopping just after a barline, with nothing played in the new bar, leaves that bar out. The count-in is seen as well as heard (a big number, still with reduced motion), and screen readers hear it once. Silent keys mutes your keys, not the clicks or playback.

## Editing without a pointer

Each note in the roll is a button. On a focused note: ↑ ↓ change its pitch (Shift: an octave), ← → move it, Shift+← → change its length, Delete removes it, Escape lets go. Ctrl+Z (⌘Z) undoes. Letter keys always play the piano. The List view has every note with buttons to change it, for screen readers and anyone who prefers a list.

## Parts

Plays on the [GM sounds](/docs/components/piano-audio) through `src/lib/band/sounds.js`, like the band. The roll is [`<piano-roll edit>`](/docs/components/groovebox); the data is a clip from `src/lib/music/clip.js`.
