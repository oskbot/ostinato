---
title: "<note-scratch>"
description: "Home is a scratch: what you play rises over the keys and is saved on this device."
---

Home's tool, the whole band's first touch: the piano is already open, and home is a scratch. Everything you play there (and on any page) is this opening's recording, saved on this device as you play, never overwritten and never deleted but by you. A reload carries on with it; coming back after a gap (its last note over 30 minutes ago, or on another day) opens a fresh one, and the old one stays in All.

```html
<note-scratch data-slot="tool"></note-scratch>
```

No attributes. Over the notes, the quiet line on the left and three 44px buttons on the right (the view, [↻ loop](/docs/components/scratch-loop), the pencil): one row (48px) from 23rem (390 and up), two (92px) on the smallest phones. Where one row is tight (up to 30rem) the word "Scratch" gives way, still read out, and the time names it; a named scratch's name ends in an ellipsis. Each keeps its height from the first paint, so nothing moves as you play:

- which scratch and how much ("Scratch, 7:40 · 23 notes"; how long is in the list), and All scratches (All › on a phone), to [Projects and scratches](/recordings);
- how to show your notes, one [`<view-pick>`](/docs/components/view-pick) button opening the five: Falling notes ([`<note-fall>`](/docs/components/note-fall), rising from the keys); Names and MIDI (the same, each note's name or number over its key, large while it's new); Chords and Staff ([`<note-trail>`](/docs/components/note-trail): the chord now, big and centred, the last few behind it; or a staff, now at the centre, scrolling). Each follows what you play, and on a saved scratch the replay's playhead. Picking Names, Chords, Staff or MIDI changes the app-wide notation; the view also goes in the address (`?view=staff`, beside `?r=`), replaced, not added to history, so a link opens a scratch as its sender saw it: the link wins for that page, the setting stays as it is. The notation views write your own notes only, for now. Edit in Sketchpad ends the row, the pencil alone, named "Edit in Sketchpad". Before the first note only "Play any key" shows: the rest keeps its place, unseen, so nothing moves when it appears.

Edit in Sketchpad takes the notes since your last pause (4 s of silence), quantised to the sixteenth, adds them as a new bar in [the sketchpad](/tools/sketchpad)'s clip (its last 8 bars, if it ran long) and opens it. It never says no: when the sketch is full, the phrase starts a new sketch and the full one is kept with the recording, one tap away in the list. Each phrase taken is kept with the recording too.

The app's own sounds on the dock (a card, a lesson's Play, a loop for its first 2 minutes) land in the scratch too, as `source: "app"` with their label: in the falling view they are hollow, dashed bars, yours filled. The notation views (names, chords, staff, MIDI) show your own notes only, for now. The line's count, Edit in Sketchpad and "Play any key" go by your own notes; a scratch with only the app's sounds isn't saved. Hidden notes (an ear quiz's answer) and a replay are never recorded.

Screen readers hear "Recording" once, when your first note starts it, never per note.

With `?r=<id>` in the address it shows that saved recording instead (keys you play there go to today's scratch), with Play: it plays again on the keys, in the time you played it, as demo notes, so it isn't recorded twice.

The way into lessons isn't on the canvas: on home, the top bar holds it (Start here, to the first step, before you've started one; then Continue lesson; Lessons once every step is done).
