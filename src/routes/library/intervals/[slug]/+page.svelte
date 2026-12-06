<script>
	import { resolve } from "$app/paths";
	import { INTERVALS, intervalById, intervalNotes } from "#lib/music/intervals.js";
	import { chordBySlug } from "#lib/music/library.js";
	import { pretty } from "#lib/music/chords.js";
	let { data } = $props();
	const iv = $derived(intervalById(data.slug));
	const n = $derived(intervalNotes(iv));
	const i = $derived(INTERVALS.indexOf(iv));
	// the same distance from another root, so the ear learns the size, not the keys
	const other = $derived(intervalNotes(iv, "F"));
	const chords = $derived((iv.inChords || []).map((s) => chordBySlug(s)).filter(Boolean));
	const play = (midi, gap) => document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi, gap, duration: 1400 } }));
	const names = (x) => x.names.map(pretty).join(" ");
</script>

<svelte:head>
	<title>{iv.name} · ostinato</title>
	<meta property="og:title" content={iv.name} />
	<meta name="description" content="{iv.mood[0].toUpperCase() + iv.mood.slice(1)}. {iv.about}" />
	<meta name="ostinato:notes" content={n.names.join(" ")} />
</svelte:head>

<p class="step"><a href={resolve("/library")}>Library</a> · <a href={resolve("/library/intervals")}>intervals</a> · {iv.semis} half steps</p>
<h1>{iv.name}</h1>
<p class="mood">{iv.mood}</p>

<key-map notes={n.names.join(" ")} marks="from {iv.short}" play="notes"></key-map>
<menu class="hear" data-plays>
	<button type="button" onclick={() => play(n.midi, 450)}>Apart</button>
	<button type="button" onclick={() => play(n.midi, 0)}>Together</button>
</menu>

<p>{iv.about}</p>

{#if chords.length}
	<h2>In the chords</h2>
	<ul class="chips">
		{#each chords as c}<li><a href={resolve(`/library/chords/${c.slug}`)}>{c.label}</a></li>{/each}
	</ul>
{/if}

{#key iv.id}
	<quest-list title="Your turn">
		<quest-item type="sequence" quest-id="iv-{iv.id}-c" notes={n.sharps.join(" ")}>From C: play {names(n)}</quest-item>
		<quest-item type="sequence" quest-id="iv-{iv.id}-f" notes={other.sharps.join(" ")}>Same distance from F: {names(other)}</quest-item>
	</quest-list>
{/key}

<nav class="more" aria-label="Other intervals">
	{#if INTERVALS[i - 1]}<a href={resolve(`/library/intervals/${INTERVALS[i - 1].id}`)}>‹ {INTERVALS[i - 1].name}</a>{/if}
	{#if INTERVALS[i + 1]}<a href={resolve(`/library/intervals/${INTERVALS[i + 1].id}`)}>{INTERVALS[i + 1].name} ›</a>{/if}
</nav>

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
	h1 {
		margin-bottom: 0;
	}
	.mood {
		margin-top: 0.2rem;
		color: var(--color-text-info);
		font-size: 1.1rem;
	}
	.hear {
		display: flex;
		gap: 0.5rem;
		padding: 0;
		margin: 0 0 1rem;
	}
	.hear button {
		flex: 1;
		min-height: 3rem;
		border: 0;
		border-radius: var(--radius);
		background: var(--color-accent);
		color: var(--color-on-accent, white);
		font-weight: 600;
		font-size: 1.05rem;
	}
	.hear button + button {
		background: var(--color-bg-2);
		color: inherit;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		padding: 0;
		list-style: none;
	}
	.chips a {
		display: flex;
		align-items: center;
		min-height: 2.75rem;
		padding: 0 0.9rem;
		border-radius: 99rem;
		background: var(--color-bg-2);
		color: inherit;
		text-decoration: none;
		font-weight: 600;
	}
	.more {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		margin-top: 2rem;
	}
	.more a {
		display: flex;
		align-items: center;
		min-height: 2.75rem;
		padding: 0 0.9rem;
		border-radius: var(--radius);
		background: var(--color-bg-2);
		color: inherit;
		text-decoration: none;
		font-weight: 600;
	}
	.more a:only-child:last-child {
		margin-left: auto;
	}
</style>
