---
title: "Learn piano by playing"
---

<script>
	import ExerciseList from "#lib/ExerciseList.svelte";
	import { resolve } from "$app/paths";
</script>

Short steps that each end in music: a chord, a loop, a jam with a band.
The keyboard at the bottom of the screen is yours on every page, or
plug in a MIDI keyboard. No account, no scores, just play.

<a class="start" href={resolve("/ex/practice/001-triad-c-major")}>Start with your first chord</a>

Never touched a piano? <a href={resolve("/ex/intro/001-without-a-piano")}>Begin with the keys and the notes</a>.

<ExerciseList sections={["ex/practice"]} />

Where this is going: from your first chord all the way to playing like
Bill Evans. Read the <a href={resolve("/info/vision")}>vision</a>.
