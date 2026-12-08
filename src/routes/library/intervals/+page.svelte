<script>
	import { resolve } from "$app/paths";
	import { INTERVALS, intervalNotes } from "#lib/music/intervals.js";
	import { pretty } from "#lib/music/chords.js";
	import { subscribe } from "#lib/store/collection.js";
	import { ui } from "#lib/i18n/index.js";
	let mine = $state({});
	$effect(() => subscribe((s) => (mine = s)));
</script>

<svelte:head>
	<title>{ui("nav_intervals")} · ostinato</title>
	<meta property="og:title" content={ui("nav_intervals")} />
	<meta name="description" content={ui("intervals_meta")} />
</svelte:head>

<h1>{ui("nav_intervals")}</h1>
<p>{ui("intervals_intro")}</p>

<ul class="grid">
	{#each INTERVALS as iv}
		<li>
			<entry-card notes={intervalNotes(iv).midi.join(" ")} gap="500" label={iv.name}><a href={resolve(`/library/intervals/${iv.id}`)} data-found={mine[`interval:${iv.id}`] ? "" : undefined}
				><strong>{iv.short}</strong><span lang="en">{iv.name}</span><small>{intervalNotes(iv).names.map(pretty).join(" → ")} · {iv.semis}</small></a
			></entry-card>
		</li>
	{/each}
</ul>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
		gap: 0.6rem;
		padding: 0;
		list-style: none;
	}
	.grid a {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.8rem 0.4rem;
		border-radius: var(--radius);
		background: var(--color-bg-2);
		color: var(--color-text-info);
		text-decoration: none;
	}
	.grid a[data-found] {
		background: var(--color-surface, white);
		box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08);
		color: inherit;
	}
	.grid strong {
		font-size: 1.6rem;
		line-height: 1.2;
	}
	.grid span {
		font-weight: 600;
	}
	.grid small {
		color: var(--color-text-info);
	}
</style>
