<script>
	import { resolve } from "$app/paths";
	import { chords, chordBySlug } from "#lib/music/library.js";
	import { pages, tidyTitle } from "#lib/content.js";
	let { data } = $props();
	const chord = $derived(chordBySlug(data.slug));
	const lessons = $derived(chord.lessons.map((path) => pages.find((p) => p.path === path)).filter(Boolean));
	const i = $derived(chords.indexOf(chord));
</script>

<svelte:head>
	<title>{chord.label} chord · ostinato</title>
	<meta property="og:title" content="{chord.label} chord" />
	<meta name="description" content={chord.about} />
	<meta name="ostinato:notes" content={chord.notes.join(" ")} />
</svelte:head>

<p class="step"><a href={resolve("/library")}>Library</a> · chords</p>
<chord-view name={chord.symbol}></chord-view>

<p>{chord.about}</p>

<h2>Your turn</h2>
{#key chord.symbol}
	<quest-list title="Play it">
		<quest-item type="chord" quest-id="lib-{chord.slug}" notes={chord.sharps.join(" ")} window-ms="1200"
			>Play {chord.label} ({chord.notes.join("–").replaceAll("#", "♯")}), any octave</quest-item
		>
	</quest-list>
{/key}

{#if lessons.length}
	<h2>Where you meet it</h2>
	<ul>
		{#each lessons as l}<li><a href={resolve(`/${l.path}`)}>{tidyTitle(l.title)}</a></li>{/each}
	</ul>
{/if}

<nav class="more">
	{#each chords as c}
		<a href={resolve(`/library/chords/${c.slug}`)} aria-current={c === chord ? "page" : undefined}>{c.label}</a>
	{/each}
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
	.more {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 2rem;
	}
	.more a {
		min-width: 3rem;
		padding: 0.6rem 0.8rem;
		text-align: center;
		border-radius: var(--radius);
		background: var(--color-bg-2);
		color: inherit;
		text-decoration: none;
		font-weight: 600;
	}
	.more a[aria-current] {
		background: var(--color-accent);
		color: white;
	}
</style>
