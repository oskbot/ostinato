---
title: "Components"
description: "The web components ostinato is made of: plain HTML elements, attributes in, DOM events out."
line: "The elements ostinato is made of."
---

Every part of ostinato is a custom HTML element: attributes in, DOM events out, styled by tag and state attributes, no shadow DOM, no framework inside. They're meant to work on any page, and to be published on npm.

## The instrument

- [`<piano-app>`](/docs/components/piano-app): the dock at the bottom, keys across the screen
- [`<piano-vst>`](/docs/components/piano-vst): a keyboard wired to a synth and a MIDI picker
- [`<piano-layout>`](/docs/components/piano-layout): a playable keyboard, made of `<piano-octave>` and `<piano-note>`
- [`<piano-audio>`](/docs/components/piano-audio): the sound, all 128 General MIDI programs and drums
- [`<piano-midi>`](/docs/components/piano-midi): pick a MIDI keyboard and output

## Lessons

- [`<entry-card>`](/docs/components/entry-card): a library card with ▶ and a ⋯ menu
- [`<quest-list>`](/docs/components/quest-list): an exercise, with `<quest-item>`s
- [`<quest-practice>`](/docs/components/quest-practice): Again, Loop, Next key and Every root inside a library `<quest-list>`
- [`<ai-chat>`](/docs/components/ai-chat): talk with an AI you bring; it plays keys and opens lessons
- [`<input-pick>`](/docs/components/input-pick): what do you play on? Opens the piano
- [`<tone-shift>`](/docs/components/tone-shift): move one key of a sounding chord or interval
- [`<chord-shapes>`](/docs/components/chord-shapes): every chord a step needs, side by side before you play
- [`<key-map>`](/docs/components/key-map): a picture of keys with notes marked
- [`<chord-view>`](/docs/components/chord-view): a chord, seen and heard
- [`<scale-view>`](/docs/components/scale-view): a scale in any key
- [`<scale-chords>`](/docs/components/scale-chords): the chords built on each degree of a scale
- [`<ear-quiz>`](/docs/components/ear-quiz): hear a chord, name it

## The band

- [`<jam-band>`](/docs/components/jam-band): a band that loops your chords
- [`<band-intro>`](/docs/components/band-intro): a step's intro, folded to one line on a phone
- [`<beat-tap>`](/docs/components/beat-tap): tap along to a click or drums and see if you rush or drag
- [Groovebox parts](/docs/components/groovebox): `<step-grid>`, `<piano-roll>`, `<note-view>`
- [`<sketch-pad>`](/docs/components/sketch-pad): record a few bars, fix them, share them as a link ([clips and links](/docs/clips))
- [`<note-fall>`](/docs/components/note-fall): notes as bars over the keys, rising as you play or falling onto them
- [`<gm-sounds>`](/docs/components/gm-sounds): every sound, by family
- [`<device-panel>`](/docs/components/device-panel): device controls and `<device-params>` tables generated from one declaration

## Around the site

- [`<link-preview>`](/docs/components/link-preview): cards for links in text
- [`<key-shortcuts>`](/docs/components/key-shortcuts): the page's accesskey shortcuts
- [`<note-scratch>`](/docs/components/note-scratch): Home's workspace, play and keep the last phrase
- [`<recording-list>`](/docs/components/recording-list): Projects and scratches, everything you played
- [`<favourites-list>`](/docs/components/favourites-list): everything you kept, newest first
- [`<progress-view>`](/docs/components/progress-view): steps done and what you've found
- [`<lesson-list>`](/docs/components/lesson-list): the path, by stage
