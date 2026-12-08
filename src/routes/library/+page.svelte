<script>
	import Shell from "#lib/Shell.svelte";
	import { resolve } from "$app/paths";
	import { chords } from "#lib/music/library.js";
	import { SCALES } from "#lib/music/scales.js";
	import { INTERVALS } from "#lib/music/intervals.js";
	import { subscribe } from "#lib/store/collection.js";
	import { ui } from "#lib/i18n/index.js";

	// what you've played yourself, kept on this device
	let mine = $state({});
	$effect(() => subscribe((s) => (mine = s)));
	const count = (kind, list, id) => list.filter((x) => mine[`${kind}:${x[id]}`]).length;
	const sections = $derived([
		{ href: "/library/chords", title: "Chords", n: count("chord", chords, "slug"), of: chords.length, about: "Three or four notes at once: eight kinds, on every key." },
		{ href: "/library/intervals", title: "Intervals", n: count("interval", INTERVALS, "id"), of: INTERVALS.length, about: "Two notes and the distance between them." },
		{ href: "/library/scales", title: "Scales", n: count("scale", SCALES, "id"), of: SCALES.length, about: "The notes a song lives in. Play a riff, find its scale." },
		{ href: "/library/notes", title: ui("nav_notes"), about: ui("notes_about") },
	]);
</script>

<svelte:head><title>Library · ostinato</title></svelte:head>

<Shell shell="index" label="" title="Library" line="What music is made of. Play one yourself and it's collected.">

<ul class="sections">
	{#each sections as s}
		<li>
			<a href={resolve(s.href)}>
				<strong>{s.title}</strong>
				<span>{s.about}</span>
				{#if s.of}
					<meter min="0" max={s.of} value={s.n}></meter>
					<small>{s.n} of {s.of} found</small>
				{/if}
			</a>
		</li>
	{/each}
	<li>
		<a href={resolve("/favourites")}>
			<strong>{ui("nav_favourites")}</strong>
			<span>{ui("fav_about")}</span>
		</a>
	</li>
</ul>


</Shell>

<style>
	.sections {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
		gap: 0.7rem;
		padding: 0;
		list-style: none;
	}
	.sections a {
		display: grid;
		gap: 0.25rem;
		padding: 0.9rem 1rem;
		border-radius: var(--radius);
		background: var(--color-surface, white);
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
