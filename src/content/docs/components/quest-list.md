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
| `pressNoteName` | play that note, any octave, on its own | `name`: "G#" |
| `pressNote` | play that exact key, on its own | `note`: "C4" |
| `sequence` | play these in order, starting on its own | `notes`: "C D E" |
| `studio` | do that in the studio: loop a phrase (`loop`), record a layer (`layer`), give a track notes (`track`), play every track back (`play`), share it (`share`) or save it (`save-midi`, `save-audio`). The tools say so with `studio:do` (`src/lib/studio.js`); reading never does | `do`: one or more, any of them; `drums`: a kit track; `tracks`: at least that many playing |
| `chord` | play these together, and nothing else | `notes`, `window-ms` (how close in time, 1000) |

It listens for someone doing the exercise, not someone playing around, so noodling on the keys doesn't tick steps by chance (the rules are in `ui/quest-match.js`, tested in `tests/quest-match.js`):

- "On its own": no other key held, and none struck in the 0.4 s before it.
- A sequence starts over on a wrong note; striking the last right one again is fine.
- A chord counts when the keys held (plus any struck in the last 0.4 s) are its notes and no others, so you can keep two fingers down and move the third. One key at a time, as with a mouse, the keys played in the last `window-ms` count instead. A doubled note of the chord is fine.

The text inside a `<quest-item>` is what it asks, short; `tip` is how, a line shown under it while it is the current step; `quest-id` keeps its id steady. Note names climb: in "G B D F" each is the next key up with that name. Notes the app plays itself (a demo) don't count.

## The list

| Attribute | |
| --- | --- |
| `title` | its heading (default "Your turn") |
| `after` | a line the card shows once every step is done: what that was ("That was a C major scale: do re mi."). Words that are only true after playing go here, not in the page |
| `no-hints` | don't light the keys; follows the app's "Light the keys" switch in ⋯ |
| `complete` | reflected once every quest is done |
| `measuring` | set for a moment while it measures its steps |

A step you finish stays up, ticked, for a beat (0.9 s) before the next one shows; nothing is lit and nothing counts in that beat. The card is the task and nothing over it: the step, its tip, and a dot per step (done, now, to come). Its title and the count are there for screen readers only. Its ⋯ menu has "Light the keys" and, once a step is done, "Back a step" and "Start again"; with nothing to offer, there is no ⋯. A hidden `role="status"` line tells screen readers how it's going: "Yes. Next: …", or "Back to: …".

## On the page

On a lesson step or a library entry (the [entry shell](/docs/shells)) the list is the page's task. On a phone it comes right under the name and holds to the top of the page as you scroll, with the Next row held above the keys; where the page is short of room (the keys open on a small phone) both simply sit in the page. On a wide screen it takes the side column, level with the name, the Next row under it. Anywhere else (a docs page) it stays in the text.

It holds still. It lays out each of its steps once, as the current one, and keeps the height of the tallest (`--steps-h`, measured again when its width changes), so the card and the Next row under it don't move from step to step: not for a longer tip, the ✓ beat, or all done. On a wide screen a lesson page starts at the top instead of centred, and the card is at least tall enough for a two-line tip, so it sits in the same place from one lesson to the next. Pressing Next, the card and the Next row cross-fade where they are (view transitions `quest` and `steps`, 200 ms, none with reduced motion) while the reading changes beside them.

## Events

`quest:done { id }` for each, then `quests:complete`. A lesson page turns its Next button on with it. With `then="57 60 64"` (midi numbers, `then-gap` ms apart, 0: together) the step ends on music: a beat after the last quest those notes play on the keys (`notes:play`), the chord or loop you just learned. `again()` starts it over; `back()` undoes the last step.

## Compact

`<quest-list compact>` is the one-line card of a lesson on a workspace page (the studio lessons): the step now and the count, its tip folded under it, unfolded with a tap; all done, the last step stays, ticked. Put it in `<div data-slot="card">` with a sound to hear first (a `<loop-toggle>`), the tool under it as `data-slot="tool"`, so the card never takes the tool's room: 46 px at 320.
