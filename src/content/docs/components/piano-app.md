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
| `quiet` | set by it: Silent keys in its settings; what you play makes no sound, lessons and the band still do (`quiet` in `ostinato:device`) |
| `chord` | set by it: the chord you hold, like `Am`, shown big in the bar |
| `held` | set by it: the midi numbers the bar shows, when two or more (`52 55 60`) |
| `keep` | show ☆ in the bar while it shows two notes or more |
| `kept` | ☆ shows pressed (filled): what the bar shows is kept already. The page sets it |
| `favourites` | the id of a popover with your favourites ([`<keep-list>`](/docs/components/keep-list)'s panel): a door to it, a starred square, starts the bar |
| `chord-library` | path to the chord library, including the site's base path if needed; defaults to `/library/chords` |
| `settings` | the settings are open |

Tap a chord name to open its library page. Chords without a page show as plain text. If you hold three or more notes the dock doesn't recognize as a chord, it shows “no name yet” after the notes.

When you let go of two notes or more, the bar keeps showing them (and the chord name) for 3 s, to read, open or keep.

The bar is one row of one height whatever it shows, on a phone too: its buttons are 44 px, and the notes sit between them on one line that ends in … when the bar is narrow, the chord's name first. With `keep`, ☆ keeps its place while it's away, so nothing moves when a chord comes.

It reflects `from` (MIDI number of the first key on screen) and `keys` (white keys on screen). It shows about one key per 48 px, and moves by itself to keys a lesson lights, never while you hold one.

## Events

`noteon` / `noteoff` bubble up from its keyboard. It listens on `document`:

```js
// play notes on the dock, one after the other, lit as they sound
document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [60, 64, 67], gap: 300, duration: 1400 } }));
// hidden: true plays without lighting (ear training)
// move the dock so these keys are on screen
document.dispatchEvent(new CustomEvent("notes:show", { detail: { midi: [57, 60, 64] } }));
// unfold: false moves the keys there but leaves a folded dock folded
document.dispatchEvent(new CustomEvent("notes:show", { detail: { midi: [57, 60, 64], unfold: false } }));
```

## Hold

`notes:play { midi, hold: owner }` holds keys down until that owner says otherwise, for a sound that stays while a page changes it (a chord moving one voice at a time). The owner is whoever asks, the element itself or a string. Each call is the whole shape it holds now: the dock lets go of what's gone, presses what's new, and a note in both rings on without being struck again. `midi: []` lets go of all of it.

```js
document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [60, 64, 67], hold: this } }));
document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [60, 65, 69], hold: this } })); // C rings on
document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [], hold: this } })); // let go, on disconnect too
```

A page that holds notes is its own keyboard, so holding never opens a folded dock or moves its keys (send `notes:show` with `unfold: false` if you want them there). Held notes are demos: they light the keys, and lessons don't count them. You can still play the same keys: a lesson hears your note, and the key rings until both you and the hold let go. The window losing focus lets go of your keys, not of a hold; folding the keys lets go of every hold. Holds don't loop and aren't what ↻ repeats.

## Keep

With `keep`, ☆ shows in the bar while it shows two notes or more, held or just let go. A tap fires `notes:keep { midi, keep }` (bubbling): `keep` is true to keep those exact notes, false to let them go (when `kept` is set). The page stores them and sets `kept`; ostinato keeps them in your [favourites](/favourites) ([your data](/docs/data)).

## Hints

`notes:hint { kind, midi, state, label }` on `document` lights keys as the dock's own state: each gets `kind-hint="state"` (`keep-hint`, `keep-hint="done"`), an empty `midi` clears that kind, and `label` is what the bar says while nothing sounds ("Play C/E: E G C"). A lesson's own lit keys win when both light at once. `<keep-list>` uses it to practise a favourite; lessons and the band will move to it.

## Loop

After a page plays something through `notes:play`, ↻ shows in the bar: press it and that sound repeats until you press it again, fold the keys, or a page sends `notes:stop`. Send `loop: true` to start looping straight away. A new sound while it loops takes over the loop. Loop speed (½× to 2×) is in the settings, kept as `speed` in `ostinato:settings`. It fires `loop:start` and `loop:stop`.

Notes it plays this way carry `demo: true`, so exercises don't count them as yours. Shortcuts are on [computer keys](/docs/keys).

## How notes are written

The settings also hold "Write the notes as": names, chord symbols, a staff or MIDI numbers
(`notation` in `ostinato:settings`, `src/lib/store/notation.js`). Changing it there, or in
[`<jam-band>`](/docs/components/jam-band)'s own switch, tells every page at once
(`notation:change` on `document`) and sticks after reload; [`<note-view>` and `<piano-roll>`](/docs/components/groovebox)
follow it unless a page pins one of them to a view.
