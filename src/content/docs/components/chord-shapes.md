---
title: "<chord-shapes>"
description: "Every chord a step needs, side by side before you play: see, hear and try each."
---

What a step asks of your hands, all together before you press Play: each chord as a small picture of keys with its name, in order. Tap one to hear it; its keys stay lit on the dock so you can find and try it there.

```html
<chord-shapes chords="Am F C G"></chord-shapes>
```

<chord-shapes chords="Am F C G"></chord-shapes>

| Attribute | |
| --- | --- |
| `chords` | chord symbols in order, space separated or JSON; each drawn as the band voices it, a repeat once |

Property `shapes = [{ caption, midi, marks }]` instead of `chords`: exact keys, for the band's own voicings and a riff's notes. Every picture spans the same keys, so you can see what moves.

[`<jam-band>`](/docs/components/jam-band) shows one above its Play, made from its chords (or its riff) and the parts you play, so a lesson with a band needs nothing more. A lesson with a loop and no band declares one.

Events out: `notes:play { midi }` from each [`<key-map>`](/docs/components/key-map), `notes:show { midi }`.
