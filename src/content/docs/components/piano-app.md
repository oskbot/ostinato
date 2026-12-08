---
title: "<piano-app>"
description: "The keyboard dock at the bottom of every page: keys across the width, octaves, sound and MIDI settings."
---

The instrument dock: thumb-sized keys across the full width of the screen, a bar to move octaves and transpose, the sound and MIDI settings behind ⚙︎, and a fold. The site has one, at the bottom, kept between pages.

```html
<piano-app>
  <p><a href="/docs/midi">Help with MIDI keyboards</a></p>
</piano-app>
```

Buttons you put inside join its bar; a paragraph becomes the footer of its settings; anything else joins the end of its settings. The settings are a modal dialog in the site's shared dialog look: a header with a title and ✕, a scrolling middle, a footer.

## Attributes

| Attribute | |
| --- | --- |
| `root-octave` | the octave the ‹ › buttons and computer keys are on (4: Q plays MIDI 48) |
| `transpose` | semitones every key plays above itself, -11 to 11 |
| `octaves` | show exactly this many, instead of fitting the screen |
| `folded` | only the bar shows |
| `quiet` | set by it: Silent keys in its settings; what you play makes no sound, lessons and the band still do (`ostinato:quiet`) |
| `chord` | set by it: the chord you hold, like `Am`, shown big in the bar; stays 1.5 s after you let go |
| `chord-library` | path to the chord library, including the site's base path if needed; defaults to `/library/chords` |
| `settings` | the settings are open |

Tap a chord name to open its library page. Chords without a page show as plain text. If you hold three or more notes the dock doesn't recognize as a chord, it shows “no name yet” after the notes.

It reflects `from` (MIDI number of the first key on screen) and `keys` (white keys on screen). It shows about one key per 48 px, and moves by itself to keys a lesson lights, never while you hold one.

## Events

`noteon` / `noteoff` bubble up from its keyboard. It listens on `document`:

```js
// play notes on the dock, one after the other, lit as they sound
document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [60, 64, 67], gap: 300, duration: 1400 } }));
// hidden: true plays without lighting (ear training)
// move the dock so these keys are on screen
document.dispatchEvent(new CustomEvent("notes:show", { detail: { midi: [57, 60, 64] } }));
```

## Loop

After a page plays something through `notes:play`, ↻ shows in the bar: press it and that sound repeats until you press it again, fold the keys, or a page sends `notes:stop`. Send `loop: true` to start looping straight away. A new sound while it loops takes over the loop. Loop speed (½× to 2×) is in the settings, kept in `ostinato:speed`. It fires `loop:start` and `loop:stop`.

Notes it plays this way carry `demo: true`, so exercises don't count them as yours. Shortcuts are on [computer keys](/docs/keys).
