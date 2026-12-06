---
title: "Computer keys"
description: "Play the piano with your computer's letters, and the shortcuts for the dock and the lessons."
---

The letters of your computer keyboard play the dock from anywhere on the site, unless you're typing in a field.

<key-map notes="C D E F G A B C" marks="Q W E R T Y U I"></key-map>

**Q** is C, and the letters to its right climb the white keys up to **]**, a G. The **number row** above them plays the black keys: 2 is C♯, 3 is D♯, 5 is F♯ and so on. The bottom row carries on from there: **Z** is the A after that G, up to **/**, with the row above it (A, S, F, G…) as its black keys. Hold a few at once for chords.

## Shortcuts

| Key | What it does |
| --- | --- |
| ← → | the dock an octave down or up |
| Shift ← → | transpose: every key plays a half step lower or higher |
| Shift ↓ | back to C |
| H | hide or show the keys |
| ? | piano settings: sound and MIDI |
| Escape | close what's open, else hide the keys |
| Space | play: the band, a chord, a scale, the quiz |
| Enter | next step, in a lesson |

The page you're on lists its own shortcuts in the piano settings (⚙︎).

## For developers

Any button with `aria-keyshortcuts` gets its key, through [`<key-shortcuts>`](/docs/components/key-shortcuts). Screen readers announce the same attribute, so a shortcut is written once.
