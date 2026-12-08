---
title: "<scale-chords>"
description: "The chords built on each degree of a scale: seen, heard, playable on the dock, and linked to the chord library."
---

```html
<scale-chords scale="tizita-minor" root="G"></scale-chords>
```

<scale-chords scale="tizita-minor" root="G"></scale-chords>

| Attribute | |
| --- | --- |
| `scale` | an id from the [library](/library/scales): major, double-harmonic, tizita-minor, blues… |
| `root` | the key: C, Eb, G, F#… |
| `base` | site root for chord links (default `/`) |

Reflects `empty` (on scales with no chords, like chromatic) and `practising` while listening on the dock. Events out: `notes:play`, `notes:show`, and `notes:hint { kind: "scale", midi, state, label }`. Derived from `chordsOf()` in `src/lib/music/scales.js`.
