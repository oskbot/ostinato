<script>
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { onMount } from "svelte";
	import { SCALES, ROOTS, scaleById, buildScale, relatives, twins, chordsOf } from "#lib/music/scales.js";
	import { chordBySlug } from "#lib/music/library.js";
	import { pretty } from "#lib/music/chords.js";
	import KeepToggle from "#lib/KeepToggle.svelte";
	import { ui } from "#lib/i18n/index.js";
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
</script>

<svelte:head>
	<title>{ui("scale_title", { name: scale.name })} · ostinato</title>
	<meta property="og:title" content={ui("scale_title", { name: scale.name })} />
	<meta name="description" content="{scale.mood}. {scale.about}" />
	<meta name="ostinato:notes" content={[...buildScale(scale.id, "C").notes, "C"].join(" ")} />
</svelte:head>

<scale-view scale={scale.id} {root}></scale-view>

<KeepToggle id="scale:{scale.id}" notes={s.midi} name="{pretty(root)} {scale.name.toLowerCase()}" extra={{ root }} />

<p lang="en">{scale.about}</p>
{#if scale.aka}{@const [before, after] = ui("also_called", { names: "\u0000" }).split("\u0000")}<p class="aka">{before}<span lang="en">{scale.aka.join(", ")}</span>{after}</p>{/if}

{#key s.sharps.join()}
	<quest-list title={ui("your_turn")}>
		<quest-item type="sequence" quest-id="scale-{scale.id}" notes={[...s.sharps, s.sharps[0]].join(" ")}
			>{ui("quest_scale_up", { scale: `${pretty(root)} ${scale.name.toLowerCase()}`, notes: [...s.notes, s.notes[0]].map(pretty).join(" ") })}</quest-item
		>
	</quest-list>
{/key}

{#if rel.length || same.length}
	<h2>{ui("same_keys")}</h2>
	<ul class="chips" lang="en">
		{#each same as t}<li><a href={resolve(`/library/scales/${t.id}`) + `?key=${encodeURIComponent(root)}`}>{pretty(root)} {t.name.toLowerCase()}</a></li>{/each}
		{#each rel as r}<li><a href={resolve(`/library/scales/${r.scale.id}`) + `?key=${encodeURIComponent(r.root)}`}>{pretty(r.root)} {r.scale.name.toLowerCase()}</a></li>{/each}
	</ul>
	<p class="aka">{ui("same_keys_about", { scale: `${pretty(root)} ${scale.name.toLowerCase()}` })}</p>
{/if}

{#if triads.length}
	<h2>{ui("its_chords")}</h2>
	<p class="aka">{ui("its_chords_about")}</p>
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



<nav class="more" aria-label={ui("other_scales")}>
	{#each others as o}
		<a lang="en" href={resolve(`/library/scales/${o.id}`)} aria-current={o === scale ? "page" : undefined}>{o.name}</a>
	{/each}
</nav>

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
