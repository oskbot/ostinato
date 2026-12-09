---
title: "Practice — the room"
---

Every sound rings in a room: turn this one up, play C major, let go, and listen to what's left.

<device-panel device="reverb"></device-panel>

<quest-list title="Your turn">
<quest-item type="chord" quest-id="room-big" notes="C E G" window-ms="1200" param="reverb.amount" min="100" tip="Slide Reverb all the way right, then play C, E and G and let go">C major in a big room</quest-item>
<quest-item type="chord" quest-id="room-dry" notes="C E G" window-ms="1200" param="reverb.amount" max="8" tip="Slide Reverb all the way left: the sound stops when your hand does">C major in no room at all</quest-item>
<quest-item type="pressAnyNote" quest-id="room-yours" tip="Set it anywhere: it stays that way on every page">Pick the room you like and play</quest-item>
</quest-list>

<details>
<summary>What the room is doing</summary>

What you hear after you let go is **reverb**: the sound bouncing off walls,
floor and ceiling, thousands of echoes so close together they blur into one
tail. A small room gives a short tail, a church a long one. Sound with none
of it is called *dry*, with lots of it *wet*.

The knob sets how much of that tail joins the sound. A little makes the
piano feel like it's somewhere; a lot blurs one chord into the next, which
is lovely slow and muddy fast. It lives in the keyboard's settings too, and
a MIDI controller's effect knob (CC 91) turns it.

</details>
