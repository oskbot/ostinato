---
title: "Plugins"
description: "How audio effects and devices plug into ostinato without modifying the host."
---

An ostinato plugin is a self-contained folder under `src/lib/plugins/<role>/<id>/` that registers itself into a host slot (`audio-fx`, and later `input`, `note-fx`, `instrument`, `clip-view`). Removing a plugin's folder leaves the host running cleanly with no empty slot and no broken audio graph.

## Host contract

- **Registry** (`src/lib/audio/devices.js`): `registerDevice({ id, role, topology, label, params, createAudio })`.
- **Audio bus** (`src/lib/audio/fx-bus.js`): `<piano-audio>` wires registered `audio-fx` devices between channel outputs and master gain (`topology: "send"` in parallel, `"insert"` in series). With no effects registered, channels pass straight through dry.
- **Parameters & MIDI**: each parameter is declared once as `{ id, label, kind, range, default, unit?, midi? }`. From that declaration come `<device-panel>` controls, versioned `ostinato:devices` storage, `<device-params>` docs tables, and automatic MIDI CC routing.

## Worked example: Reverb

`src/lib/plugins/audio-fx/reverb/` contains `audio.js` (the 1.4 s stereo convolver send node) and `index.js` (the `registerDevice` call). `src/lib/plugins/index.js` discovers every `src/lib/plugins/*/*/index.js` automatically at build time.

<device-params device="reverb"></device-params>
