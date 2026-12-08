<script>
	import Shell from "#lib/Shell.svelte";
	import { resolve } from "$app/paths";
	import { chordsOfKind } from "#lib/music/library.js";
	import { KINDS } from "#lib/music/kinds.js";
	import { pretty } from "#lib/music/chords.js";
	import { subscribe } from "#lib/store/collection.js";
	import { ui } from "#lib/i18n/index.js";
	let mine = $state({});
	$effect(() => subscribe((s) => (mine = s)));
	const sign = (k) => (k.symbol ? pretty("C" + k.symbol).slice(1).replace("b5", "♭5") : "");
</script>

<svelte:head>
	<title>Chords · ostinato</title>
	<meta property="og:title" content="Chords" />
	<meta name="description" content="Three or four notes played together. Eight kinds of chord on all twelve keys, to see, hear and play." />
</svelte:head>

<Shell shell="index" label="Library" title="Chords" line="Three or four notes played together. Hold one on the keys, anywhere in the app, and it lights up here.">
<p>{ui("chords_by_kind")}</p>

{#each KINDS as k}
	{@const all = chordsOfKind(k.id)}
	<section>
		<h2><a href={resolve(`/library/chords/${k.id}`)}>{k.name} <b>{sign(k)}</b></a></h2>
		<p>{k.mood} · {all.filter((c) => mine[`chord:${c.slug}`]).length}/12</p>
		<ul>
			{#each all as c}
				<li><a href={resolve(`/library/chords/${c.slug}`)} data-found={mine[`chord:${c.slug}`] ? "" : undefined}>{c.label}</a></li>
			{/each}
		</ul>
	</section>
{/each}

</Shell>

<style>
	section {
		margin-top: 1.6rem;
	}
	h2 {
		margin: 0;
	}
	h2 a {
		display: inline-flex;
		align-items: baseline;
		gap: 0.5rem;
		min-height: 2.75rem;
		color: inherit;
	}
	h2 b {
		color: var(--color-accent);
	}
	section p {
		margin: 0 0 0.5rem;
		color: var(--color-text-info);
		font-size: 0.9rem;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(4.2rem, 1fr));
		gap: 0.35rem;
		padding: 0;
		list-style: none;
	}
	ul a {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 2.75rem;
		border-radius: var(--radius);
		background: var(--color-bg-2);
		color: var(--color-text-info);
		text-decoration: none;
		font-weight: 600;
	}
	ul a[data-found] {
		background: var(--color-surface, white);
		box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08);
		color: inherit;
	}
</style>
