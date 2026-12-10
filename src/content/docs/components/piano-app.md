---
title: "<piano-app>"
description: "The keyboard dock at the bottom of every page: keys across the width, octaves, sound and MIDI settings."
---

The instrument dock: thumb-sized keys across the full width of the screen with `‹` `›` octave buttons on the left and right edges, a 57px bar to see what sounds, open tempo/metronome, fold the keys, and open the device-chain settings (Input → Note effect → Instrument → Audio effect) behind ⚙︎. The site has one, at the bottom, kept between pages.

```html
<piano-app></piano-app>
```

Buttons you put inside join its bar; anything else joins the end of its settings. The settings are a device row, like Ableton's device view: not a dialog but a region that opens above the bar (the bar and keys stay where they are, and keep playing), with the devices side by side in signal order: **Input** (MIDI keyboard, hidden when Web MIDI is unsupported), **Note effect** (Transpose, shifting screen, computer keys and MIDI keyboards alike), **Instrument** (Sound, Silent keys, and MIDI output when connected), and **Audio effect** ([`<device-panel>`](/docs/components/device-panel) for each registered effect, starting with Reverb on CC91). Only the row scrolls sideways: on a phone one device fills it and the next peeks in; from 48rem wide the Instrument stays at the left while the effects scroll past it. ⚙︎ (`S`) or Escape closes it; ⚙︎ always opens it on the Instrument, the thing you hear, with its neighbours peeking in; the transposed badge in the bar opens it on its Note effect (`tools/device-row-check.mjs` pins both). A slider in the row keeps its arrow keys. App-wide settings (Language, Write the notes as, Keyboard shortcuts and help links) live in the site menu (`☰`).

## Attributes

| Attribute | |
| --- | --- |
| `root-octave` | the octave the ‹ › edge buttons and computer keys are on (4: Q plays MIDI 48) |
| `transpose` | semitones every key (screen, computer keys, and MIDI in; drums ch 10 untouched) plays above itself, -11 to 11 |
| `octaves` | show exactly this many, instead of fitting the screen |
| `folded` | only the bar shows |
| `quiet` | set by it: Silent keys in its settings; what you play makes no sound, lessons and the band still do (`quiet` in `ostinato:device`) |
| `chord` | set by it: the chord you hold, like `Am`, shown big in the bar |
| `held` | set by it: the midi numbers the bar shows, when two or more (`52 55 60`) |
| `keep` | show ☆ in the bar while it shows two notes or more |
| `kept` | ☆ shows pressed (filled): what the bar shows is kept already. The page sets it |
| `favourites` | the id of a popover with your favourites ([`<keep-list>`](/docs/components/keep-list)'s panel): a door to it, a starred square, starts the bar |
| `chord-library` | path to the chord library, including the site's base path if needed; defaults to `/library/chords` |
| `settings` | the device row is open, on the device it names (`input`, `note-fx`, `audio-fx`), else on the Instrument, in the middle |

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

A page that holds notes is its own keyboard, so holding never opens a folded dock or moves its keys (send `notes:show` with `unfold: false` if you want them there). Held notes are demos: they light the keys, and lessons don't count them. You can still play the same keys: a lesson hears your note, and the key rings until both you and the hold let go. The window losing focus lets go of your keys, not of a hold; folding the keys lets go of every hold. Holds don't loop and never loop.

## Keep

With `keep`, ☆ shows in the bar while it shows two notes or more, held or just let go. A tap fires `notes:keep { midi, keep }` (bubbling): `keep` is true to keep those exact notes, false to let them go (when `kept` is set). The page stores them and sets `kept`; ostinato keeps them in your [favourites](/favourites) ([your data](/docs/data)).

## Hints

`notes:hint { kind, midi, state, label }` on `document` lights keys as the dock's own state: each gets `kind-hint="state"` (`keep-hint`, `keep-hint="done"`), an empty `midi` clears that kind, and `label` is what the bar says while nothing sounds ("Play C/E: E G C"). A lesson's own lit keys win when both light at once. `<keep-list>` uses it to practise a favourite; lessons and the band will move to it.

## Loop

The bar never starts a loop: that is on the thing that loops (a card's ⋯ Loop, a practice bar's Loop). Send `notes:play` with `loop: true`, and `label` naming what it is: the sound repeats at the bar's tempo, and a lit ■ shows in the bar, only while it runs, as its stop ("Stop loop: C major", or "Stop loop" with no label). It stops there, on folding the keys, or when a page sends `notes:stop`. A new sound while it loops takes over the loop (unless sent with `again: true`, as a replay does). The player says it with `player:state`.

Notes it plays this way carry `demo: true`, so exercises don't count them as yours. Shortcuts are on [computer keys](/docs/keys).
