---
title: "<entry-card>"
description: "A library card with quick actions: play it where it is, or open its menu."
---

A card in the library. The link inside opens the entry; along its foot, ▶ plays it right there and ⋯ opens its menu. A right click (or a long press on a phone) opens the same menu where you pressed.

```html
<entry-card notes="57 60 64" label="A minor">
  <a href="/library/chords/Am"><strong>Am</strong><small>A C E</small></a>
</entry-card>
```

<entry-card notes="57 60 64" label="A minor"><a href="../../library/chords/Am"><strong>Am</strong> A C E</a></entry-card>

## Attributes

| Attribute | |
| --- | --- |
| `notes` | what it plays, as midi numbers (60 is middle C) |
| `gap` | milliseconds between notes for ▶; 0 (default) plays them together |
| `label` | what the buttons call it, for screen readers |

## The menu

Play, One by one, Loop, Show on the keys, Open, Copy link. With no link inside (a sound with no page), there is no Open or Copy link. It is a native popover: Escape or a tap anywhere else closes it.

## Events

`card:play { midi, gap }` bubbles before it plays. It plays through `notes:play`, as a demo, so it never counts for a quest or your collection.
