---
title: "<quest-practice>"
description: "Post-completion practice controls inside a <quest-list>: Again, Loop, Next key, Every root and Up & down."
---

```html
<quest-list title="Your turn">
  <quest-item type="sequence" notes="C D E F G A B C">Play C major up</quest-item>
  <quest-practice kind="scale" id="major" root="C"></quest-practice>
</quest-list>
```

<quest-list title="Your turn">
  <quest-item type="sequence" notes="C D E F G A B C">Play C major up: C D E F G A B C</quest-item>
  <quest-practice kind="scale" id="major" root="C"></quest-practice>
</quest-list>

| Attribute | |
| --- | --- |
| `kind` | `scale`, `chord`, or `interval` |
| `id` | scale id, chord kind id, or interval id |
| `root` | starting key (`C`, `Eb`, `F#`…) |

Sits inside `<quest-list>` and reserves room for its three-button bar (Again, Loop, Next key) so completing an exercise never shifts the card. Adds Every root (circle of fourths, with a 12-dot ring and spoken key readout while on) and Up & down (scales and intervals) to the card's `⋯` menu. Events out: `notes:show`, `root:change`, and `scale:root` (for scales).
