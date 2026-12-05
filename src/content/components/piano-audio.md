---
title: "<piano-audio>"
---

The piano-audio generates the sound(s) for the "piano keyboard".

This element

### default

When inserted in a page's HTML, by default, it shows a HTML select element, to chose the from the available sounds.

```html
<piano-audio></piano-audio>
```

<piano-audio></piano-audio>

It is now possible to start using the element to play notes as audio, and stop them.

```html
<piano-audio></piano-audio>
<script>
const $pianoAudio = document.querySelector("piano-audio");
const note = { octave: 3, midi: 46, note: "A#" }
$pianoAudio.playNote(note);
setTimeout(() => {
	$pianoAudio.stopNote(note);
}, 500)
</script>
```
