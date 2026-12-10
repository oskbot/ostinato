<script>
	import Shell from "#lib/Shell.svelte";
	import { resolve } from "$app/paths";
	import { chordsOfKind } from "#lib/music/library.js";
	import { KINDS, rootFor, symbolOf } from "#lib/music/kinds.js";
	import { subscribe } from "#lib/store/found.js";
	import { ui, named } from "#lib/i18n/index.js";
	import KeyPicker from "#lib/KeyPicker.svelte";
	let mine = $state({});
	$effect(() => subscribe((s) => (mine = s)));
	// each kind named and opened in the picked key
	let root = $state("C");
	const keyed = (k) => resolve(`/library/chords/${k.id}`) + (root === "C" ? "" : `?key=${encodeURIComponent(rootFor(k, root))}`);
</script>

<svelte:head>
	<title>{ui("nav_chords")} · ostinato</title>
	<meta property="og:title" content={ui("nav_chords")} />
	<meta name="description" content={ui("chords_meta")} />
</svelte:head>

<Shell shell="index" label={ui("nav_library")} title={ui("nav_chords")} line={ui("chords_intro")}>

<KeyPicker bind:root />

{#each KINDS as k}
	{@const all = chordsOfKind(k.id)}
	<section>
		<h2 lang="en"><a href={keyed(k)}>{k.name} <b translate="no">{named(symbolOf(k, root))}</b></a></h2>
		<p><span lang="en">{k.mood}</span> · {all.filter((c) => mine[`chord:${c.slug}`]).length}/12</p>
		<ul>
			{#each all as c}
				<li><a href={resolve(`/library/chords/${c.slug}`)} aria-current={c.root === rootFor(k, root) ? "true" : undefined} data-found={mine[`chord:${c.slug}`] ? "" : undefined}>{named(c.symbol)}</a></li>
			{/each}
		</ul>
	</section>
{/each}

</Shell>

<style>
	section {
		margin-top: var(--space-5);
	}
	h2 {
		margin: 0;
	}
	h2 a {
		display: inline-flex;
		align-items: baseline;
		gap: var(--space-2);
		min-height: 2.75rem;
		color: inherit;
	}
	h2 b {
		color: var(--color-accent);
	}
	section p {
		margin: 0 0 var(--space-2);
		color: var(--color-text-info);
		font-size: 0.9rem;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(4.2rem, 1fr));
		gap: var(--space-1);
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
	ul a[aria-current] {
		outline: 2px solid var(--color-accent);
	}
</style>
