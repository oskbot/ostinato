---
title: "<keep-list>"
description: "Your favourites from the dock: practise one on the keys, open its page, add it to the sketch."
---

Your favourites, one tap from the dock. The dock's door (a starred square at the start of its bar) opens a list just above the keys, newest first. Each row has:

- ▶ to practise it: the list closes, the keys show and play it once and stay lit. Play it yourself, in any octave with the kept bass lowest (C/E wants E at the bottom), and the keys turn green for a beat and go out. Nothing is counted. ▶ is pressed while you practise; press it again to stop. Leaving the page, or a lesson's quests starting, ends it quietly.
- its name, a link to its library page when it has one
- + Sketch: adds it to the sketch in progress, in a new bar after the last (a chord held a bar; a scale or an interval one note after another). On the Sketchpad it goes straight into the pad (`clip:add`); anywhere else onto the end of your stored sketch, and you stay where you are: the row says so, with the Sketchpad a tap away.

```html
<piano-app favourites="favourites"></piano-app>
<keep-list panel="favourites" base="/"></keep-list>
```

| Attribute | |
| --- | --- |
| `panel` | the id of its popover; the dock's `favourites` attribute names the same id |
| `base` | the site's root, for the links to library pages |
| `practising` | set by it: the name you're practising |

Events, on `document`: `notes:show`, `notes:play` and `notes:hint { kind: "keep", midi, state, label }` to the dock (it lights the keys as `keep-hint`, `keep-hint="done"` when played, and says `label` in its bar); `clip:add { midi }` or `{ notes }` from + Sketch (only when a `<sketch-pad>` is on the page). It reads [your favourites](/favourites), kept on this device ([your data](/docs/data)).
