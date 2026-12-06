---
title: "Learn piano by playing"
---

<script>
	import ExerciseList from "#lib/ExerciseList.svelte";
	import { resolve } from "$app/paths";
	import ContinueButton from "#lib/ContinueButton.svelte";
</script>

Short steps that each end in music: a chord, a loop, a jam with a band.
The keyboard at the bottom of the screen is yours on every page, or
plug in a MIDI keyboard. No account, no scores, just play.

<ContinueButton />

Or wander the <a href={resolve("/library")}>library</a>: chords,
intervals and scales to see, hear and play. Every one you play yourself
gets collected there.

## The way

From your first note to playing like Bill Evans, one small step at a
time. Every step ends in music. Here's the whole road; read the
<a href={resolve("/info/vision")}>why</a>.

<ExerciseList />
