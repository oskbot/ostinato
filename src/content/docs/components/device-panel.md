---
title: "<device-panel> & <device-params>"
description: "Device controls and parameter tables generated from one declaration."
---

Every device (input, note effect, instrument, audio effect) declares its parameters once as data via `registerDevice()` in `src/lib/audio/devices.js`: `{ id, label, kind, range, default, unit?, midi? }`. Audio effects live in their own plugin folders under `src/lib/plugins/audio-fx/<id>/` (see [Plugins](/docs/plugins)).

`<device-panel device="reverb">` renders the live controls in the dock's device row ([`<piano-app>`](/docs/components/piano-app)), persists non-default values to `ostinato:devices` (`src/lib/store/devices.js`), emits `device:param { device, param, value, source }` on `document`, and stays in sync when a MIDI controller moves the mapped CC.

```html
<device-panel device="reverb"></device-panel>
<device-params device="reverb"></device-params>
```

In a lesson, put the panel on the page and have a quest wait on it with `param="<device>.<param>"` and `min` or `max`: [The room](/ex/practice/002-the-room) does this with reverb. On a phone the panel moves up with the task card, so the knob, the task and the keys are on screen together. Every registered device needs a lesson like that (`tests/content.js`).

## Reverb parameters (generated from declaration)

<device-params device="reverb"></device-params>

## Live panel

<device-panel device="reverb"></device-panel>
