---
title: "Components"
---

All the javascript web components (Custom HTML elements) used accross
the site. Here are example usages and description of the each
attributes. First check the [code documentation](https://gitlab.com/sctlib/piano/) to learn how to import
this code in a project.

The markup in the page's DOM is all HTML, and each element is styled
using CSS and each of the element's attributes (which should describe
their state and expectible visible content, or interactivity).

### piano

Are related to the piano and its controls (visual, keyboard, mouse,
touch, midi, audio).

- [piano-layout](/components/piano-layout)
- piano-octave
- piano-note
- [piano-audio](/components/piano-audio)

### midi

(these are currently not working...)

- [midi-sequencer](/components/midi-sequencer)

### ui

Unrelated to the piano, used for interactivity across the pages.

- [checkbox-count](/components/checkbox-count)

### groovebox

The band, in parts: drum steps, piano roll, notes as names, chord symbols, staff or MIDI.

- [groovebox parts](/components/groovebox): `<note-view>`, `<step-grid>`, `<piano-roll>`, `<jam-band>`
