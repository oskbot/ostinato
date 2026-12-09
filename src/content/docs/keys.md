---
title: "Computer keys"
description: "Play the piano with your computer's letters, and the shortcuts for the dock and the lessons."
---

The letters of your computer keyboard play the dock from anywhere on the site, unless you're typing in a field.

<key-map notes="C D E F G A B C" marks="Q W E R T Y U I"></key-map>

**Q** is C, and the letters to its right climb the white keys up to **]**, a G. The **number row** above them plays the black keys: 2 is C♯, 3 is D♯, 5 is F♯ and so on. The bottom row carries on from there: **Z** is the A after that G, up to **/**, with the row above it (A, S, F, G…) as its black keys. Hold a few at once for chords.

## Shortcuts

Letters alone always play. Shortcuts use the browser's own modifier with a letter: **Alt** in Chrome on Windows and Linux, **Alt+Shift** in Firefox, **Control+Option** on a Mac.

| Key | What it does |
| --- | --- |
| H | hide or show the keys |
| S | piano settings: sound, MIDI, octave |
| K | search: opens the menu with the search field ready. **Ctrl+K** (**⌘K** on a Mac) does too, without the modifier above, even while typing |
| , . | the keys an octave down or up |
| P | play: the band, a chord, a scale, the quiz |
| N | next step, in a lesson |
| Escape | close the settings or the menu |

← and → also move the keys an octave down or up, and **Shift+↑** / **Shift+↓** transpose a half step up or down, from anywhere on the page — no modifier, no need to click or tab to the keys first. Plain ↑ and ↓ are left alone, so the page still scrolls; a field, a select, an open dialog or popover, and anything else using its own arrows (tone-shift, a selected note in a piano roll) keep them too. The piano settings (⚙︎) list this page's shortcuts.

## For developers

Shortcuts are plain `accesskey` attributes on the button they press; [`<key-shortcuts list>`](/docs/components/key-shortcuts) shows them.
