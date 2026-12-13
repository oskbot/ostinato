<script>
	import Shell from "#lib/Shell.svelte";
	import { resolve } from "$app/paths";
	import { chords } from "#lib/music/library.js";
	import { SCALES } from "#lib/music/scales.js";
	import { INTERVALS } from "#lib/music/intervals.js";
	import { subscribe } from "#lib/store/found.js";
	import { ui } from "#lib/i18n/index.js";

	// what you've played yourself, kept on this device
	let mine = $state({});
	$effect(() => subscribe((s) => (mine = s)));
	const count = (kind, list, id) => list.filter((x) => mine[`${kind}:${x[id]}`]).length;
	const sections = $derived([
		{ href: "/library/chords", title: ui("nav_chords"), n: count("chord", chords, "slug"), of: chords.length, about: ui("lib_chords_about") },
		{ href: "/library/intervals", title: ui("nav_intervals"), n: count("interval", INTERVALS, "id"), of: INTERVALS.length, about: ui("lib_intervals_about") },
		{ href: "/library/scales", title: ui("nav_scales"), n: count("scale", SCALES, "id"), of: SCALES.length, about: ui("lib_scales_about") },
		{ href: "/library/notes", title: ui("nav_notes"), about: ui("notes_about") },
		{ href: "/library/rhythm", title: ui("nav_rhythm"), about: ui("lib_rhythm_about") },
	]);
</script>

<svelte:head><title>{ui("nav_library")} · ostinato</title></svelte:head>

<Shell shell="index" label="" title={ui("nav_library")} line={ui("lib_intro")}>

<ul class="sections">
	{#each sections as s}
		<li>
			<a href={resolve(s.href)}>
				<strong>{s.title}</strong>
				<span>{s.about}</span>
				{#if s.of}
					<meter min="0" max={s.of} value={s.n}></meter>
					<small>{ui("lib_found", { n: s.n, of: s.of })}</small>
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
		gap: var(--space-3);
		padding: 0;
		list-style: none;
	}
	.sections a {
		display: grid;
		gap: var(--space-1);
		padding: var(--space-4) var(--space-4);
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
		margin-top: var(--space-1);
	}
	.sections small {
		color: var(--color-text-info);
		font-size: 0.8rem;
	}
</style>
