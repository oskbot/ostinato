---
title: "<ear-quiz>"
description: "Ear training: it plays a chord you can't see, you say what it was."
---

```html
<ear-quiz kinds="major minor" rounds="8"></ear-quiz>
```

<ear-quiz kinds="major minor" rounds="4"></ear-quiz>

A wrong answer plays both chords side by side, so you hear the difference.

| Attribute | |
| --- | --- |
| `kinds` | what to tell apart: `major minor 7 maj7 m7` (default "major minor") |
| `rounds` | how many in a go (8) |

Events out: `notes:play { midi, gap, hidden: true }` (the dock plays without lighting keys), and `quiz:end { right, total, passed }`, passed at 3 out of 4 or better.
