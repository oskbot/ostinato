---
title: "<tone-shift>"
description: "Move one key of a sounding chord or interval and hear what changes."
---

Slide the upper note of this third to F. C stays down as E moves: the name is now a fourth.

<tone-shift notes="C E" selected="1" compare="raise" base="../.."></tone-shift>

```html
<tone-shift notes="C E" selected="1" compare="raise"></tone-shift>
<tone-shift notes="C E G" selected="1" compare="lower"></tone-shift>
```

Hold a marked key to sound the shape. Drag along the key fronts, or onto the black key itself. You can also tap the neighbour of the selected key, or select a note button and press either arrow button. On a focused note button, the left and right arrow keys lower and raise it. On the dock or a MIDI keyboard, play a chord tone to select it, then its neighbour to move it. Demo notes never edit the shape.

A screen reader hears the change and its result, for example “E to E flat. C minor.” At the last free key it also hears “Lower limit reached” or “Upper limit reached”; the corresponding step button is disabled. Tones cannot cross or coincide. A recognised name opens its library entry. “No name yet” is not a link.

| Attribute | Meaning |
| --- | --- |
| `notes` | A space-separated set of note names ascending from middle C, or exact MIDI pitches (0–127). Default `C E G`. |
| `selected` | Starting tone index, counting from zero; defaults to the second tone. |
| `compare` | Optional `lower` or `raise`: suggest the first half-step move using both note names. |
| `base` | Path to the site root for library links, default `/`. Use `../..` on a page three levels deep. |

`tone:change` bubbles from the element with `midi` (the new pitches, low to high) and `index` (the tone moved). For sound it sends `notes:show` and `notes:play` to the dock; the `hold` owner keeps the other notes sounding until release.
