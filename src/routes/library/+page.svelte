<script>
	import { resolve } from "$app/paths";
	import { chords } from "#lib/music/library.js";
	import { SCALES } from "#lib/music/scales.js";
	import { INTERVALS } from "#lib/music/intervals.js";
	import { subscribe } from "#lib/store/collection.js";

	// what you've played yourself, kept on this device
	let mine = $state({});
	$effect(() => subscribe((s) => (mine = s)));
	const count = (kind, list, id) => list.filter((x) => mine[`${kind}:${x[id]}`]).length;
	const sections = $derived([
		{ href: "/library/chords", title: "Chords", n: count("chord", chords, "slug"), of: chords.length, about: "Three or four notes at once. Hold one on the keys and it's yours." },
		{ href: "/library/intervals", title: "Intervals", n: count("interval", INTERVALS, "id"), of: INTERVALS.length, about: "Two notes, a distance apart. Each with a song you know." },
		{ href: "/library/scales", title: "Scales", n: count("scale", SCALES, "id"), of: SCALES.length, about: "The notes a piece of music lives in, from major to gamelan. Play a riff, find its scale." },
	]);
</script>

<svelte:head><title>Library · ostinato</title></svelte:head>

<h1>Library</h1>
<p>Everything music is made of, to see, hear and play. Whatever you play yourself, here or in a lesson, gets collected; the grey ones are still out there.</p>

<ul class="sections">
	{#each sections as s}
		<li>
			<a href={resolve(s.href)}>
				<strong>{s.title}</strong>
				<span>{s.about}</span>
				<meter min="0" max={s.of} value={s.n}></meter>
				<small>{s.n} of {s.of} found</small>
			</a>
		</li>
	{/each}
</ul>


<style>
	.sections {
		display: grid;
		gap: 0.7rem;
		padding: 0;
		list-style: none;
	}
	.sections a {
		display: grid;
		gap: 0.25rem;
		padding: 0.9rem 1rem;
		border-radius: var(--radius);
		background: white;
		box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08);
		color: inherit;
		text-decoration: none;
	}
	.sections strong {
		font-size: 1.3rem;
	}
	.sections span {
		color: var(--color-text-info);
	}
	.sections meter {
		width: 100%;
		height: 0.5rem;
		margin-top: 0.3rem;
	}
	.sections small {
		color: var(--color-text-info);
		font-size: 0.8rem;
	}
</style>
