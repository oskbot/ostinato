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

### General MIDI

All 128 General MIDI programs and the drum kit are built in, synthesized with the Web Audio API (no recordings). Pick one with an attribute:

```html
<piano-audio program="40"></piano-audio> <!-- Violin -->
<piano-audio sound="gm-drums"></piano-audio> <!-- the channel 10 kit on the keys -->
```

From any page: `document.dispatchEvent(new CustomEvent("sound:select", { detail: { program: 40 } }))`. When the sound changes, `<piano-audio>` fires `sound:change { id, program, name, family }`.

Raw MIDI, on any of the 16 channels, goes in through `midiMessage`:

```js
$pianoAudio.midiMessage([0xc1, 56]);      // channel 2: Trumpet
$pianoAudio.midiMessage([0x91, 67, 90]);  // play G4, velocity 90
$pianoAudio.midiMessage([0x99, 38, 120]); // channel 10: acoustic snare
$pianoAudio.midiMessage([0xb1, 64, 127]); // sustain pedal down
$pianoAudio.midiMessage([0xe1, 0, 96]);   // pitch bend up
$pianoAudio.midiMessage([0xb1, 123, 0]);  // all notes off, held ones too
```

Understood: note on/off with velocity, program change, channel 10 drums, CC1 modulation, CC7 volume, CC10 pan, CC11 expression, CC64 sustain, CC91 reverb, CC120/123 all off, CC121 reset, RPN 0 bend range, pitch bend. Every sound is listed on [the sounds page](/tools/sounds).
