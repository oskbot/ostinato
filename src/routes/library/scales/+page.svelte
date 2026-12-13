<script>
	import Shell from "#lib/Shell.svelte";
	import { resolve } from "$app/paths";
	import { onMount } from "svelte";
	import { SCALES, FAMILIES, scalesWith, buildScale } from "#lib/music/scales.js";
	import { NAMES } from "#lib/music/chords.js";
	import { subscribe } from "#lib/store/found.js";
	import { ui, named } from "#lib/i18n/index.js";
	import KeyPicker from "#lib/KeyPicker.svelte";
	let mine = $state({});
	$effect(() => subscribe((s) => (mine = s)));

	// play a few notes on the keyboard: which scales hold all of them?
	let heard = $state([]);
	const found = $derived(heard.length ? scalesWith(heard) : []);
	// the list shows the first 24; "Show all" shows the rest
	const FEW = 24;
	let all = $state(false);
	const shown = $derived(all ? found : found.slice(0, FEW));
	onMount(() => {
		const on = (e) => {
			if (e.detail?.demo || e.detail?.midi == null) return;
			const n = NAMES[e.detail.midi % 12];
			if (!heard.includes(n)) heard = [...heard, n].slice(-7);
		};
		document.addEventListener("noteon", on);
		return () => document.removeEventListener("noteon", on);
	});
	// every scale in the picked key
	let root = $state("C");
	const keyed = (s) => resolve(`/library/scales/${s.id}`) + (root === "C" ? "" : `?key=${encodeURIComponent(root)}`);
</script>

<svelte:head><title>{ui("nav_scales")} · ostinato</title></svelte:head>

<Shell shell="index" label={ui("nav_library")} title={ui("nav_scales")} line={ui("scales_intro")}>

<KeyPicker bind:root />

<section class="finder" data-plays>
	<h2>{ui("scale_find")}</h2>
	{#if heard.length}
		{@const [before, after] = ui(found.length === 1 ? "scale_found_in_one" : shown.length < found.length ? "scale_found_some" : "scale_found_in", { notes: "\u0000", n: found.length, shown: shown.length }).split("\u0000")}
		<p>{before}<strong>{heard.map((n) => named(n)).join(" ")}</strong>{after} <button onclick={() => ((heard = []), (all = false))}>{ui("clear")}</button></p>
		<ul class="chips">
			{#each shown as f}
				<li lang="en"><a href={resolve(`/library/scales/${f.scale.id}`) + `?key=${encodeURIComponent(f.root)}`}>{named(f.root)} {f.scale.name.toLowerCase()}</a></li>
			{/each}
		</ul>
		{#if shown.length < found.length}<p><button data-all onclick={() => (all = true)}>{ui("scale_show_all", { n: found.length })}</button></p>{/if}
	{:else}
		<p>{ui("scale_find_about")}</p>
	{/if}
</section>

<!-- keyed, so each card's buttons say the new key too -->
{#key root}
{#each FAMILIES as family}
	<h2 lang="en">{family}</h2>
	<ul class="scales" lang="en">
		{#each SCALES.filter((s) => s.family === family) as s}
			{@const b = buildScale(s.id, root)}
			{@const name = `${named(root)} ${s.name.toLowerCase()}`}
			<li>
				<entry-card notes={b.midi.join(" ")} gap="220" label={name}><a href={keyed(s)} data-found={mine[`scale:${s.id}`] ? "" : undefined}>
					<strong>{name}</strong>
					<small>{s.mood}</small>
					<key-map notes={[...b.notes, b.notes[0]].join(" ")} labels="none" play="none"></key-map>
				</a></entry-card>
			</li>
		{/each}
	</ul>
{/each}
{/key}

</Shell>

<style>
	.finder {
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius);
		background: var(--color-surface, white);
		box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08);
	}
	.finder h2 {
		margin-top: 0;
	}
	.finder button {
		border: 0;
		border-radius: 99rem;
		padding: var(--space-1) var(--space-3);
		background: var(--color-bg-2);
		font: inherit;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		padding: 0;
		list-style: none;
	}
	.chips a {
		display: block;
		padding: var(--space-2) var(--space-3);
		border-radius: 99rem;
		background: var(--color-bg-2);
		color: inherit;
		text-decoration: none;
		font-weight: 600;
	}
	.scales {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
		gap: var(--space-2);
		padding: 0;
		list-style: none;
	}
	.scales a {
		display: flex;
		flex-direction: column;
		padding: var(--space-3) var(--space-3) var(--space-1);
		border-radius: var(--radius);
		background: var(--color-surface, white);
		box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08);
		color: inherit;
		text-decoration: none;
	}
	.scales a[data-found] strong::after {
		content: " ✓";
		color: var(--color-done);
	}
	.scales small {
		color: var(--color-text-info);
	}
	.scales :global(key-map) {
		margin: var(--space-2) 0;
		pointer-events: none;
	}
	.scales :global(key-row) {
		height: 2.6rem;
	}
</style>
