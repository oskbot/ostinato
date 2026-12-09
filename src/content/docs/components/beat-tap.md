---
title: "<beat-tap>"
description: "Keep time: a click or drums, you tap along, and each tap is drawn where it was heard."
---

A pulse plays, a click or a drum pattern, and you tap along on any key or on the pad. Each tap is a
strip in its bar, under the beat it was aimed at. When the bars are over it says whether you stayed
with it, rushed (earlier tap after tap) or dragged (later and later). A constant delay from speakers
or keys is never called late: only how your taps move.

```html
<beat-tap bpm="80" bars="2" on="2 4" rows="36:X.......X......." you="38"></beat-tap>
```

<beat-tap bpm="80" bars="2" on="2 4" rows="36:X.......X......." you="38"></beat-tap>

Attributes: `bpm` (set on Play unless you changed the bar's tempo here; there is one tempo, the
bar's), `beats` (4), `bars` (4), `on` (the beats you tap, 1-based; every beat when left out), `rows`
(drums instead of the click: a pattern id like `rock`, or rows as `<step-grid>` takes them), `you` (a
GM drum key the pad sounds). Reflects `playing` and `done`.

Events: `jam:end { bars, full, passed, verdict }` when it stops. `passed` is three taps of every four
beats you were to tap. The judging is `tempoJudge` in `ui/jam-judge.js`, tested in `tests/tempo-judge.js`.
