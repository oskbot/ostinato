<script>
	import { resolve } from "$app/paths";
	import { chords } from "#lib/music/library.js";
	import { subscribe } from "#lib/store/collection.js";
	let mine = $state({});
	$effect(() => subscribe((s) => (mine = s)));
</script>

<svelte:head>
	<title>Chords · ostinato</title>
	<meta property="og:title" content="Chords" />
	<meta name="description" content="Three or four notes played together. Every chord the lessons use, to see, hear and play." />
</svelte:head>

<p class="step"><a href={resolve("/library")}>Library</a> · chords</p>
<h1>Chords</h1>
<p>Three or four notes played together. Hold one on the keys, anywhere in the app, and it lights up here.</p>

<ul class="grid">
	{#each chords as c}
		<li>
			<entry-card notes={c.voicing.join(" ")} label={c.label}><a href={resolve(`/library/chords/${c.slug}`)} data-found={mine[`chord:${c.slug}`] ? "" : undefined}
				><strong>{c.label}</strong><small>{c.notes.join(" ").replaceAll("#", "♯").replace(/([A-G])b/g, "$1♭")}</small></a
			></entry-card>
		</li>
	{/each}
</ul>

<style>
	.step {
		margin: 0 0 0.5rem;
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--color-text-info);
	}
	.step a {
		color: inherit;
	}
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
		font-size: 1.8rem;
	}
	.grid small {
		color: var(--color-text-info);
	}
</style>
