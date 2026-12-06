<script>
	import { resolve } from "$app/paths";
	import { chords } from "#lib/music/library.js";
	import { SCALES } from "#lib/music/scales.js";
	import { INTERVALS } from "#lib/music/intervals.js";
</script>

<svelte:head><title>Library · ostinato</title></svelte:head>

<h1>Library</h1>
<p>Everything the lessons use, to look at, hear and play. Voicings are coming.</p>

<h2>Scales</h2>
<p><a href={resolve("/library/scales")}>All {SCALES.length} scales</a>: major and minor, the modes, blues, jazz, Ethiopian qenet, Hijaz, Japanese and gamelan scales. Play a riff and find which scale it lives in.</p>

<h2>Intervals</h2>
<p><a href={resolve("/library/intervals")}>All {INTERVALS.length} intervals</a>, from the half step to the octave: the distances every chord and scale is built from, each with a song you already know.</p>

<h2>Chords</h2>
<ul class="grid">
	{#each chords as c}
		<li>
			<a href={resolve(`/library/chords/${c.slug}`)}><strong>{c.label}</strong><small>{c.notes.join(" ").replaceAll("#", "♯")}</small></a>
		</li>
	{/each}
</ul>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(5.5rem, 1fr));
		gap: 0.6rem;
		padding: 0;
		list-style: none;
	}
	.grid a {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.9rem 0.4rem;
		border-radius: var(--radius);
		background: white;
		box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08);
		color: inherit;
		text-decoration: none;
	}
	.grid strong {
		font-size: 1.8rem;
	}
	.grid small {
		color: var(--color-text-info);
	}
</style>
