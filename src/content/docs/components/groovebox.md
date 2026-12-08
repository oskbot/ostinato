---
title: "Groovebox parts"
---

The pieces `<jam-band>` is made of, usable on their own. Each is plain
HTML: attributes in, DOM events out. The patterns are data in
`src/lib/music/patterns.js`.

`<note-view>`'s and `<piano-roll>`'s `view` picks how notes are written for
that one; left out, it follows the app-wide setting (the same one the dock's
⚙ and `<jam-band>` change), live, on every page.

### `<note-view>`: notes, written four ways

```html
<note-view notes="A C E" view="names"></note-view>
<note-view notes="B D F G" view="chord"></note-view>
<note-view notes="B C E G" chord="Cmaj7" view="staff"></note-view>
<note-view notes="C E G" view="midi"></note-view>
```

<note-view notes="A C E" view="names"></note-view>
<note-view notes="B D F G" view="chord"></note-view>
<note-view notes="B C E G" chord="Cmaj7" view="staff"></note-view>
<note-view notes="C E G" view="midi"></note-view>

A bar of walking bass on the bass clef. Timed notes are `midi@step+length`, 16 steps to the bar (4 is a quarter note):

```html
<note-view chord="Dm7" clef="bass" view="staff"
  notes="38@0+4 41@4+4 45@8+4 42@12+4"></note-view>
```

<note-view chord="Dm7" clef="bass" view="staff" notes="38@0+4 41@4+4 45@8+4 42@12+4"></note-view>

### `<step-grid>`: a drum machine

Each row is `key:steps`, by General MIDI percussion key; `.` rest, `x` hit, `X` accent,
`o` ghost. Tap a step to toggle it: it fires `step:toggle { key, step, on, rows }`.

```html
<step-grid rows="42:X.x.X.x.X.x.X.x. 38:....X.......X... 36:X.....x.X......." step="4"></step-grid>
```

<step-grid rows="42:X.x.X.x.X.x.X.x. 38:....X.......X... 36:X.....x.X......." step="4"></step-grid>

### `<piano-roll>`: one bar, folded

```html
<piano-roll chord="Am" step="9" notes="45@0+6 45@8+6 41@14+2"></piano-roll>
```

<piano-roll chord="Am" step="9" notes="45@0+6 45@8+6 41@14+2"></piano-roll>

### `<jam-band>`: all of it, playing

```html
<jam-band chords='["Dm7","G7","Cmaj7","Cmaj7"]' feel="swing" voice-lead notation="staff" mute="" open></jam-band>
```

<jam-band chords='["Dm7","G7","Cmaj7","Cmaj7"]' bpm="90" feel="swing" voice-lead notation="staff" mute="" open></jam-band>
