<script>
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { onMount } from "svelte";
	import { SCALES, ROOTS, scaleById, buildScale, relatives, twins, chordsOf } from "#lib/music/scales.js";
	import { chordBySlug } from "#lib/music/library.js";
	import { pretty } from "#lib/music/chords.js";
	let { data } = $props();

	let root = $state("C");
	onMount(() => {
		const k = page.url.searchParams.get("key");
		if (ROOTS.includes(k)) root = k;
		const on = (e) => (root = e.detail.root);
		document.addEventListener("scale:root", on);
		return () => document.removeEventListener("scale:root", on);
	});
	const scale = $derived(scaleById(data.slug));
	const s = $derived(buildScale(data.slug, root));
	const rel = $derived(relatives(scale).map((r) => ({ ...r, root: s.notes[r.n] })));
	const same = $derived(twins(scale));
	const triads = $derived(chordsOf(scale.steps, root));
	const sevenths = $derived(chordsOf(scale.steps, root, true));
	const chordLink = (symbol) => symbol && chordBySlug(symbol.replace("#", "sharp")) && resolve(`/library/chords/${symbol.replace("#", "sharp")}`);
	const label = (sym) => pretty(sym).replace("b5", "♭5").replace("#5", "♯5");
	const others = $derived(SCALES.filter((x) => x.family === scale.family));
</script>

<svelte:head>
	<title>{scale.name} scale · ostinato</title>
	<meta property="og:title" content="{scale.name} scale" />
	<meta name="description" content="{scale.mood}. {scale.about}" />
	<meta name="ostinato:notes" content={[...buildScale(scale.id, "C").notes, "C"].join(" ")} />
</svelte:head>

<p class="step"><a href={resolve("/library")}>Library</a> · <a href={resolve("/library/scales")}>scales</a> · {scale.family}</p>
<scale-view scale={scale.id} {root}></scale-view>

<p>{scale.about}</p>
{#if scale.aka}<p class="aka">Also called {scale.aka.join(", ")}.</p>{/if}

{#key s.sharps.join()}
	<quest-list title="Your turn">
		<quest-item type="sequence" quest-id="scale-{scale.id}" notes={[...s.sharps, s.sharps[0]].join(" ")}
			>Play {pretty(root)} {scale.name.toLowerCase()} up: {[...s.notes, s.notes[0]].map(pretty).join(" ")}</quest-item
		>
	</quest-list>
{/key}

{#if rel.length || same.length}
	<h2>Same keys, another home</h2>
	<ul class="chips">
		{#each same as t}<li><a href={resolve(`/library/scales/${t.id}`) + `?key=${encodeURIComponent(root)}`}>{pretty(root)} {t.name.toLowerCase()}</a></li>{/each}
		{#each rel as r}<li><a href={resolve(`/library/scales/${r.scale.id}`) + `?key=${encodeURIComponent(r.root)}`}>{pretty(r.root)} {r.scale.name.toLowerCase()}</a></li>{/each}
	</ul>
	<p class="aka">These use exactly the keys of {pretty(root)} {scale.name.toLowerCase()}, starting somewhere else. Hear how the home note changes the mood.</p>
{/if}

{#if triads.length}
	<h2>Its chords</h2>
	<p class="aka">Stack every other note of the scale, starting on each note in turn.</p>
	<ol class="chords">
		{#each triads as c, i}
			<li>
				<small>{c.degree}</small>
				{#if chordLink(c.symbol)}<a href={chordLink(c.symbol)}>{label(c.symbol)}</a>{:else}<span>{c.symbol ? label(c.symbol) : "–"}</span>{/if}
				{#if sevenths[i].symbol}<small>{label(sevenths[i].symbol)}</small>{/if}
			</li>
		{/each}
	</ol>
{/if}



<nav class="more">
	{#each others as o}
		<a href={resolve(`/library/scales/${o.id}`)} aria-current={o === scale ? "page" : undefined}>{o.name}</a>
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
	.aka {
		color: var(--color-text-info);
		font-size: 0.9rem;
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
	.chords {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(3.6rem, 1fr));
		gap: 0.25rem;
		padding: 0;
		list-style: none;
	}
	.chords li {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.4rem 0.1rem;
		border-radius: var(--radius);
		background: var(--color-surface, white);
		font-weight: 700;
	}
	.chords a {
		color: var(--color-accent);
	}
	.chords small {
		font-weight: normal;
		font-size: 0.65rem;
		color: var(--color-text-info);
	}
	.more {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 2rem;
	}
	.more a {
		padding: 0.6rem 0.8rem;
		border-radius: var(--radius);
		background: var(--color-bg-2);
		color: inherit;
		text-decoration: none;
		font-weight: 600;
	}
	.more a[aria-current] {
		background: var(--color-accent);
		color: var(--color-on-accent, white);
	}
</style>
