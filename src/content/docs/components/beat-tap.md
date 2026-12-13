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

The kit shows as a read-only [`<step-grid>`](/docs/components/jam-band), the beats numbered over it; under it one lane per bar, each beat's line right under its first step, your taps drawn where they were heard. A tap that doesn't count says why at once, under the lanes.

Attributes: `bpm` (set on Play unless you changed the bar's tempo here; there is one tempo, the
bar's), `beats` (4), `bars` (4), `on` (the beats you tap, 1-based; every beat when left out), `rows`
(drums instead of the click: a pattern id like `rock`, or rows as `<step-grid>` takes them), `you` (a
GM drum key the pad sounds). Reflects `playing` and `done`.

Events: `jam:end { bars, full, passed, verdict, dropped }` when it stops. `passed` is three taps of every four
beats you were to tap. The judging is `tempoJudge` in `ui/jam-judge.js`, tested in `tests/tempo-judge.js`.

## A tune to copy

With `notes`, it is a one-bar tune to copy instead, one thing at a time: **watch** (▶ plays it, each
beat lit, on the keys too), **your turn** (a bar counted in, then you tap it on any key or the pad; a
hand and an outline sit on the beat to tap now and on its key), and **what I heard** (your taps played
back, each beat marked: tapped, a rest kept silent, a rest you filled, a note you missed; the wrong beat
shakes and ▶ shows it again). Your delay is taken out first, so a late sound is never a mistake.

```html
<beat-tap notes="60" rest="3" bpm="80" move after="That silence is a rest."></beat-tap>
```

<beat-tap notes="60" rest="3" bpm="80" move after="That silence is a rest."></beat-tap>

Attributes: `notes` (MIDI, one per beat; one number for every beat), `rest` (the silent beats,
1-based), `bpm`, `move` (tap a beat to put the rest there; the tune plays again so), `after` (words
shown once it's played right; with `move`, only once the rest has moved), `keep` (a concept, `rest`: played right, your tune is kept as your own project, "Saved" said only once it's stored), `bare` (nothing lit on the keys, no hand). Reflects `phase` (`watch`,
`turn`, `heard`) and `playing`. Events: `jam:end { passed, plan, states, offset, notes, rest }` after
each turn, `tune:change { notes, rest }` when the rest moves, `tune:kept { concept, id }` once it's stored. Judged by `tuneJudge` in
`ui/jam-judge.js`, tested in `tests/tune-judge.js`.
