---
title: "<piano-layout>"
---

The piano-layout generates the visual layout of a piano.

### default

When inserted in a page's HTML, by default, it shows one octave of the piano, from `C` to `C`.

```html
<piano-layout></piano-layout>
```

<piano-layout></piano-layout>

### `show-octaves`

Will show the index number of the octaves displayed.

```html
<piano-layout
	show-octaves="true"
	octaves="2"
	></piano-layout>
```

<piano-layout
	show-octaves="true"
	octaves="2"
	></piano-layout>

- Also accessible via the shortcur `ArrowUp` and `ArrowDown`

### `show-notes`

Will show the "name" of the note.

```html
<piano-layout
	show-notes="true"
	octaves="2"
	></piano-layout>
```

<piano-layout
	show-notes="true"
	octaves="2"
	></piano-layout>

### `naming convention`

By default `english`, the `naming-convention` can also be `latin`

Here in latin.

```html
<piano-layout
	show-octaves="true"
	show-notes="true"
	octaves="2"
	convention="latin"
	></piano-layout>
```

<piano-layout
	show-octaves="true"
	show-notes="true"
	octaves="2"
	convention="latin"
	></piano-layout>

### root-octave

A number to increase or decrease the root octave, base root note of the piano-layout.

Also accessible via the keyboard shortcut `ArrowDown` and `ArrowUp`.

### modal-shift

A number, to increase or decrease the root note as played when
touching the original note with any user input. The number is a "semitone value".

So as the root note of the layout is always `C`, a `modal-shift` of `1` will
make the `C#` note being played when the `C` note is pressed (mouse, touch, keyboard).

Also accessible via the keyboard shortcut `Shift + ArrowLeft` and `Shift + ArrowRight`.

It for example allows to play all the note from a major scale, while only playing the white notes.

```html
<piano-layout
	show-octaves="true"
	show-notes="true"
	octaves="2"
	modal-shift="1"
	input-mouse="true"
	></piano-layout>
```

<piano-layout
	show-octaves="true"
	show-notes="true"
	octaves="2"
	modal-shift="3"
	input-mouse="true"
	></piano-layout>
