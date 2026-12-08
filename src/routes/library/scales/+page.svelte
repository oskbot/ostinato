<script>
	import Shell from "#lib/Shell.svelte";
	import { resolve } from "$app/paths";
	import { onMount } from "svelte";
	import { SCALES, FAMILIES, scalesWith, buildScale } from "#lib/music/scales.js";
	import { NAMES } from "#lib/music/chords.js";
	import { subscribe } from "#lib/store/collection.js";
	import { ui, named } from "#lib/i18n/index.js";
	let mine = $state({});
	$effect(() => subscribe((s) => (mine = s)));

	// play a few notes on the keyboard: which scales hold all of them?
	let heard = $state([]);
	const found = $derived(heard.length ? scalesWith(heard) : []);
	onMount(() => {
		const on = (e) => {
			if (e.detail?.demo || e.detail?.midi == null) return;
			const n = NAMES[e.detail.midi % 12];
			if (!heard.includes(n)) heard = [...heard, n].slice(-7);
		};
		document.addEventListener("noteon", on);
		return () => document.removeEventListener("noteon", on);
	});
	const sample = (s) => buildScale(s.id, "C");
</script>

<svelte:head><title>{ui("nav_scales")} · ostinato</title></svelte:head>

<Shell shell="index" label={ui("nav_library")} title={ui("nav_scales")} line={ui("scales_intro")}>

<section class="finder" data-plays>
	<h2>{ui("scale_find")}</h2>
	{#if heard.length}
		{@const [before, after] = ui(found.length === 1 ? "scale_found_in_one" : "scale_found_in", { notes: "\u0000", n: found.length }).split("\u0000")}
		<p>{before}<strong>{heard.map((n) => named(n)).join(" ")}</strong>{after} <button onclick={() => (heard = [])}>{ui("clear")}</button></p>
		<ul class="chips">
			{#each found.slice(0, 24) as f}
				<li lang="en"><a href={resolve(`/library/scales/${f.scale.id}`) + `?key=${encodeURIComponent(f.root)}`}>{named(f.root)} {f.scale.name.toLowerCase()}</a></li>
			{/each}
		</ul>
	{:else}
		<p>{ui("scale_find_about")}</p>
	{/if}
</section>

{#each FAMILIES as family}
	<h2 lang="en">{family}</h2>
	<ul class="scales" lang="en">
		{#each SCALES.filter((s) => s.family === family) as s}
			{@const b = sample(s)}
			<li>
				<entry-card notes={b.midi.join(" ")} gap="220" label={s.name}><a href={resolve(`/library/scales/${s.id}`)} data-found={mine[`scale:${s.id}`] ? "" : undefined}>
					<strong>{s.name}</strong>
					<small>{s.mood}</small>
					<key-map notes={[...b.notes, "C"].join(" ")} labels="none" play="none"></key-map>
				</a></entry-card>
			</li>
		{/each}
	</ul>
{/each}

</Shell>

<style>
	.finder {
		padding: 0.8rem 1rem;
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
		padding: 0.3rem 0.8rem;
		background: var(--color-bg-2);
		font: inherit;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		padding: 0;
		list-style: none;
	}
	.chips a {
		display: block;
		padding: 0.45rem 0.7rem;
		border-radius: 99rem;
		background: var(--color-bg-2);
		color: inherit;
		text-decoration: none;
		font-weight: 600;
	}
	.scales {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
		gap: 0.6rem;
		padding: 0;
		list-style: none;
	}
	.scales a {
		display: flex;
		flex-direction: column;
		padding: 0.7rem 0.8rem 0.2rem;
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
		margin: 0.5rem 0;
		pointer-events: none;
	}
	.scales :global(key-row) {
		height: 2.6rem;
	}
</style>
