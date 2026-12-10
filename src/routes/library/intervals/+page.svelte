<script>
	import Shell from "#lib/Shell.svelte";
	import { resolve } from "$app/paths";
	import { INTERVALS, intervalNotes } from "#lib/music/intervals.js";
	import { subscribe } from "#lib/store/found.js";
	import { ui, named } from "#lib/i18n/index.js";
	import KeyPicker from "#lib/KeyPicker.svelte";
	let mine = $state({});
	$effect(() => subscribe((s) => (mine = s)));
	// every interval from the picked root, so none belongs to C
	let root = $state("C");
	const keyed = (iv) => resolve(`/library/intervals/${iv.id}`) + (root === "C" ? "" : `?key=${encodeURIComponent(root)}`);
</script>

<svelte:head>
	<title>{ui("nav_intervals")} · ostinato</title>
	<meta property="og:title" content={ui("nav_intervals")} />
	<meta name="description" content={ui("intervals_meta")} />
</svelte:head>

<Shell shell="index" label={ui("nav_library")} title={ui("nav_intervals")} line={ui("intervals_intro")}>

<KeyPicker bind:root />

<!-- keyed, so each card's buttons say the new root too -->
{#key root}
<ul class="grid">
	{#each INTERVALS as iv}
		{@const n = intervalNotes(iv, root)}
		<li>
			<entry-card notes={n.midi.join(" ")} gap="500" label="{named(root)} {iv.name.toLowerCase()}"><a href={keyed(iv)} data-found={mine[`interval:${iv.id}`] ? "" : undefined}
				><strong>{iv.short}</strong><span lang="en">{iv.name}</span><small>{n.names.map((x) => named(x)).join(" → ")} · {iv.semis}</small></a
			></entry-card>
		</li>
	{/each}
</ul>
{/key}

</Shell>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
		gap: var(--space-2);
		padding: 0;
		list-style: none;
	}
	.grid a {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: var(--space-3) var(--space-2);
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
