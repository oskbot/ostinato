---
title: "<piano-vst>"
description: "A keyboard wired to a synth and a MIDI picker: the instrument inside the dock."
---

A [`<piano-layout>`](/docs/components/piano-layout) wired to a [`<piano-audio>`](/docs/components/piano-audio) synth, with [`<piano-midi>`](/docs/components/piano-midi) to pick a keyboard. Drop it in a page and you have an instrument; [`<piano-app>`](/docs/components/piano-app) is built on it.

```html
<piano-vst></piano-vst>
```

Put your own `<piano-layout>`, `<piano-audio>` or `<piano-midi>` inside to set their attributes; it makes the ones missing.

Keys from the screen, the computer or code reach the synth as notes. A MIDI keyboard's raw messages go straight to the synth (velocity, pedal, program changes, pitch bend). It hears every note first, on `window` in the capture phase, so sound never waits on a lesson. It wakes the audio on the first touch anywhere, and on iPhone it plays through the silent switch.

`panic()` stops everything, held notes and pedal included.
