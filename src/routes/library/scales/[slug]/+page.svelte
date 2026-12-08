<script>
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { onMount } from "svelte";
	import { SCALES, ROOTS, scaleById, buildScale, relatives, twins, chordsOf } from "#lib/music/scales.js";
	import { chordBySlug } from "#lib/music/library.js";
	import { pretty } from "#lib/music/chords.js";
	import KeepToggle from "#lib/KeepToggle.svelte";
	import Shell from "#lib/Shell.svelte";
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
	const chordLink = (symbol) => {
		const c = symbol && chordBySlug(symbol.replace("#", "sharp"));
		return c && resolve(`/library/chords/${c.slug}`);
	};
	const label = (sym) => pretty(sym).replace("b5", "♭5").replace("#5", "♯5");
	const others = $derived(SCALES.filter((x) => x.family === scale.family));
	const families = [...new Set(SCALES.map((x) => x.family))];
	// next and back go round the scales of its family, in this key
	const at = $derived(others.indexOf(scale));
	const keyed = (x) => resolve(`/library/scales/${x.id}`) + (root === "C" ? "" : `?key=${encodeURIComponent(root)}`);
</script>

<svelte:head>
	<title>{scale.name} scale · ostinato</title>
	<meta property="og:title" content="{scale.name} scale" />
	<meta name="description" content="{scale.mood}. {scale.about}" />
	<meta name="ostinato:notes" content={[...buildScale(scale.id, "C").notes, "C"].join(" ")} />
</svelte:head>

<Shell shell="entry" label="Scale" title="{pretty(root)} {scale.name.toLowerCase()}" line={scale.mood} nextLabel="Other {scale.family.toLowerCase()} scales" railLabel="Scales">
<scale-view scale={scale.id} {root}></scale-view>

<KeepToggle id="scale:{scale.id}" notes={s.midi} name="{pretty(root)} {scale.name.toLowerCase()}" extra={{ root }} />

{#key s.sharps.join()}
	<quest-list title="Your turn">
		<quest-item type="sequence" quest-id="scale-{scale.id}" notes={[...s.sharps, s.sharps[0]].join(" ")}
			>Play {pretty(root)} {scale.name.toLowerCase()} up: {[...s.notes, s.notes[0]].map(pretty).join(" ")}</quest-item
		>
	</quest-list>
{/key}

<p>{scale.about}</p>
{#if scale.aka}<p class="aka">Also called {scale.aka.join(", ")}.</p>{/if}



{#if rel.length || same.length}
	<h2>Same keys, another home</h2>
	<ul class="chips">
		{#each same as t}<li><a href={resolve(`/library/scales/${t.id}`) + `?key=${encodeURIComponent(root)}`}>{pretty(root)} {t.name.toLowerCase()}</a></li>{/each}
		{#each rel as r}<li><a href={resolve(`/library/scales/${r.scale.id}`) + `?key=${encodeURIComponent(r.root)}`}>{pretty(r.root)} {r.scale.name.toLowerCase()}</a></li>{/each}
	</ul>
	<p class="aka">These use exactly the keys of {pretty(root)} {scale.name.toLowerCase()}, starting somewhere else. Hear how the home note changes the mood.</p>
{/if}

{#if triads.length}
	<details>
	<summary>Its chords</summary>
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
	</details>
{/if}



{#snippet next()}
	{@const after = others[(at + 1) % others.length]}
	{@const before = others.at(at - 1)}
	{#if others.length > 1}
		<a rel="next" href={keyed(after)}>{after.name} ›</a>
		<a rel="prev" href={keyed(before)} aria-label={before.name}>‹</a>
	{/if}
{/snippet}
{#snippet rail()}
	{#each families as f}
		<h2>{f}</h2>
		<ul>
			{#each SCALES.filter((x) => x.family === f) as x}<li><a href={keyed(x)} aria-current={x === scale ? "page" : undefined}>{x.name}</a></li>{/each}
		</ul>
	{/each}
{/snippet}
</Shell>

<style>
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
	details {
		margin: 1.5rem 0;
	}
	summary {
		padding: 0.7rem 0;
		font-weight: 600;
		font-size: 1.15rem;
		cursor: pointer;
	}
</style>
