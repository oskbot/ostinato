---
title: "<piano-midi>"
description: "Pick the MIDI keyboard that plays, and the output that hears what you play."
---

The MIDI settings: a button to ask the browser for MIDI, a picker for the keyboard that plays and one for an output, and a line saying how it's going. It lives in the dock's settings; setting up a keyboard is in [A MIDI keyboard](/docs/midi).

```html
<piano-midi></piano-midi>
```

No attributes to set. It never asks for permission by itself, only from the button; once allowed, it connects on its own next time.

## State

| Attribute | |
| --- | --- |
| `mode` | optional: `in` (input status, connect, input port, last note) or `out` (output port only); omit to show both |
| `state` | `unsupported` (no Web MIDI), `idle`, `pending`, `denied`, `failed`, `ready` |
| `inputs` | how many keyboards are plugged in |
| `has-output` | set when `state` is `ready` and at least one MIDI output port exists |
| `pedal` | while the sustain pedal is down |

Inside: `<p name="status">`, `<button name="connect">`, `<select name="input">`, `<select name="output">`, `<output name="last">` (the last note and its velocity).

## Events

`midi:change { state, inputs, input, output }` whenever any of it changes: plugging, unplugging, picking.

One Web MIDI connection serves the whole page: every `<piano-layout input-midi="true">` plays from the keyboard picked here, and `output-midi="true"` sends to the output. Keyboards come and go while you play; one unplugged mid-note has its notes let go, so nothing hangs. The choice is kept on this device as `midiIn` and `midiOut` in `ostinato:device`.
