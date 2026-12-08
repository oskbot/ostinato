---
title: "<quest-list>"
description: "An exercise: things to play, one at a time, that light their keys and know when you've done them."
---

An exercise. It shows one task at a time, lights its keys on the dock, listens to what you play, and moves on when you've done it.

```html
<quest-list title="Find it">
  <quest-item type="pressNoteName" name="E">Find E</quest-item>
  <quest-item type="chord" notes="E G B" window-ms="1200">Play E minor</quest-item>
  <quest-item type="sequence" notes="C D E">C, D, then E</quest-item>
</quest-list>
```

<quest-list title="Find it">
<quest-item type="pressNoteName" quest-id="doc-e" name="E">Find E</quest-item>
<quest-item type="chord" quest-id="doc-em" notes="E G B" window-ms="1200">Play E minor</quest-item>
<quest-item type="sequence" quest-id="doc-ced" notes="C D E">C, D, then E</quest-item>
</quest-list>

## Quests

| `type` | Done when you | Attributes |
| --- | --- | --- |
| `pressAnyNote` | play any key | |
| `pressNoteName` | play that note, any octave | `name`: "G#" |
| `pressNote` | play that exact key | `note`: "C4" |
| `sequence` | play these in order | `notes`: "C D E" |
| `chord` | hold these together | `notes`, `window-ms` (how close in time, 1000) |

The text inside a `<quest-item>` is what it asks, short; `tip` is how, a line shown under it while it is the current step; `quest-id` keeps its id steady. Note names climb: in "G B D F" each is the next key up with that name. Notes the app plays itself (a demo) don't count.

## The list

| Attribute | |
| --- | --- |
| `title` | its heading (default "Your turn") |
| `no-hints` | don't light the keys; follows the app's "Light the keys" switch in ⋯ |
| `complete` | reflected once every quest is done |

Its ⋯ menu has "Light the keys" and "Start again". A hidden `role="status"` line tells screen readers how it's going: "Yes. Next: …".

## On the page

The list is the lesson's quest tracker. On a phone it sits after the reading and holds on to the bottom of the screen, right above the keys, so the task stays next to your hands while you scroll. On a wide screen it takes its own column beside the reading and stays in view.

## Events

`quest:done { id }` for each, then `quests:complete`. A lesson page turns its Next button on with it. `again()` starts it over.
