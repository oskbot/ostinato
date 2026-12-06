---
title: "<scale-view>"
description: "A scale in any key: its keys, notes, degrees and step pattern, and buttons to hear it."
---

```html
<scale-view scale="dorian" root="D"></scale-view>
```

<scale-view scale="dorian" root="D"></scale-view>

| Attribute | |
| --- | --- |
| `scale` | an id from the [library](/library/scales): major, dorian, blues, tizita-minor… |
| `root` | the key: C, Eb, F#… |
| `keys` | `1` hides the key picker |

Events out: `notes:play { midi, gap }`, and `scale:root { root }` when you pick another key (the attribute changes too). Scales are data in `src/lib/music/scales.js`, where a scale is only its steps.
