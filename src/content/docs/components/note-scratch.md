---
title: "<note-scratch>"
description: "Home is a scratch: what you play rises over the keys and is saved on this device."
---

Home's tool, the whole band's first touch: the piano is already open, and home is a scratch. Everything you play there (and on any page) is this opening's recording, saved on this device as you play, never overwritten and never deleted but by you. A reload carries on with it; coming back after a gap (its last note over 30 minutes ago, or on another day) opens a fresh one, and the old one stays in All.

```html
<note-scratch data-slot="tool"></note-scratch>
```

One attribute, `flow` (home has it): play a phrase and pause, and it loops it; play over it and that pass is a layer; stop playing and it lets go ([how](/docs/components/scratch-loop)). Without it (a studio lesson) ↻ loops on a tap. Home is the canvas whole: "Play any key" over its top left until your first note, and the view button in its top right corner. The rest is in the site's top bar, the same on every page: [↻ loop](/docs/components/scratch-loop) in its loop slot (this element moves it there while it's on the page, beside its own tools where there's no such bar), and Project, this take in the [Sketchpad](/docs/components/sketch-pad) (`?r=`), once it has a note of yours. Both slots keep their place before they show, so nothing moves. All your scratches are in the menu ([Projects and scratches](/recordings)). A saved scratch (`?r=`, reflects `saved`) keeps a row over its notes: its name, All scratches and Play.

- how to show your notes, one [`<view-pick>`](/docs/components/view-pick) button opening the five: Falling notes ([`<note-fall>`](/docs/components/note-fall), rising from the keys); Names and MIDI (the same, each note's name or number over its key, large while it's new); Chords and Staff ([`<note-trail>`](/docs/components/note-trail): the chord now, big and centred, the last few behind it; or a staff, now at the centre, scrolling). Each follows what you play, and on a saved scratch the replay's playhead. Picking Names, Chords, Staff or MIDI changes the app-wide notation; the view also goes in the address (`?view=staff`, beside `?r=`), replaced, not added to history, so a link opens a scratch as its sender saw it: the link wins for that page, the setting stays as it is. Before the first note only "Play any key" shows: the view keeps its place, unseen, so nothing moves when it appears.

Edit in Sketchpad takes the notes since your last pause (4 s of silence), quantised to the sixteenth, adds them as a new bar in [the sketchpad](/tools/sketchpad)'s clip (its last 8 bars, if it ran long) and opens it. It never says no: when the sketch is full, the phrase starts a new sketch and the full one is kept with the recording, one tap away in the list. Each phrase taken is kept with the recording too.

The app's own sounds (a card, a lesson's Play, the dock's loop and home's ↻ loop, on every pass for 2 minutes from its start) land in the scratch too, as `source: "app"` with their label, and show in every view: hollow, dashed bars in the falling view (names and MIDI too) and hollow heads on the staff, yours filled. The line's count, Edit in Sketchpad and "Play any key" go by your own notes; a scratch with only the app's sounds isn't saved. Hidden notes (an ear quiz's answer) and a replay are never recorded.

Screen readers hear "Recording" once, when your first note starts it, never per note.

With `?r=<id>` in the address it shows that saved recording instead (keys you play there go to today's scratch), with Play: it plays again on the keys, in the time you played it, as demo notes, so it isn't recorded twice.

The way into lessons isn't on the canvas: on home, the top bar holds it (Start here, to the first step, before you've started one; then Continue lesson; Lessons once every step is done).
