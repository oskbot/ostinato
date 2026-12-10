<script>
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { onMount } from "svelte";
	import { SCALES, ROOTS, scaleById, buildScale, relatives, twins } from "#lib/music/scales.js";
	import KeepToggle from "#lib/KeepToggle.svelte";
	import { ui, named } from "#lib/i18n/index.js";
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
	const others = $derived(SCALES.filter((x) => x.family === scale.family));
	const families = [...new Set(SCALES.map((x) => x.family))];
	// next and back go round the scales of its family, in this key
	const at = $derived(others.indexOf(scale));
	const keyed = (x) => resolve(`/library/scales/${x.id}`) + (root === "C" ? "" : `?key=${encodeURIComponent(root)}`);
</script>

<svelte:head>
	<title>{ui("scale_title", { name: scale.name })} · ostinato</title>
	<meta property="og:title" content={ui("scale_title", { name: scale.name })} />
	<meta name="description" content="{scale.mood}. {scale.about}" />
	<meta name="ostinato:notes" content={[...buildScale(scale.id, "C").notes, "C"].join(" ")} />
</svelte:head>

<Shell shell="entry" label={ui("one_scale")} title="{named(root)} {scale.name.toLowerCase()}" titleLang="en" line={scale.mood} lineLang="en" nextLabel={ui("other_scales")} railLabel={ui("nav_scales")}>
<scale-view scale={scale.id} {root}></scale-view>

<KeepToggle id="scale:{scale.id}" notes={s.midi} name="{named(root)} {scale.name.toLowerCase()}" extra={{ root }} />

{#key scale.id}
	<quest-list title={ui("your_turn")}>
		<quest-item type="sequence" quest-id="scale-{scale.id}" notes={[...s.sharps, s.sharps[0]].join(" ")}
			>{ui("quest_scale_up", { scale: `${named(root)} ${scale.name.toLowerCase()}`, notes: [...s.notes, s.notes[0]].map((n) => named(n)).join(" ") })}</quest-item
		>
		<quest-practice kind="scale" id={scale.id} {root}></quest-practice>
	</quest-list>
{/key}

<p lang="en">{scale.about}</p>
{#if scale.aka}{@const [before, after] = ui("also_called", { names: "\u0000" }).split("\u0000")}<p class="aka">{before}<span lang="en">{scale.aka.join(", ")}</span>{after}</p>{/if}



{#if rel.length || same.length}
	<h2>{ui("same_keys")}</h2>
	<ul class="chips" lang="en">
		{#each same as t}<li><a href={resolve(`/library/scales/${t.id}`) + `?key=${encodeURIComponent(root)}`}>{named(root)} {t.name.toLowerCase()}</a></li>{/each}
		{#each rel as r}<li><a href={resolve(`/library/scales/${r.scale.id}`) + `?key=${encodeURIComponent(r.root)}`}>{named(r.root)} {r.scale.name.toLowerCase()}</a></li>{/each}
	</ul>
	<p class="aka">{ui("same_keys_about", { scale: `${named(root)} ${scale.name.toLowerCase()}` })}</p>
{/if}

{#if scale.steps.length < 12}
	<scale-chords scale={scale.id} {root} base={resolve("/")}></scale-chords>
{/if}



{#snippet next()}
	{@const nextScale = others[(at + 1) % others.length]}
	{@const prevScale = others.at(at - 1)}
	{#if others.length > 1}
		<a rel="next" href={keyed(nextScale)}><span lang="en">{nextScale.name} ›</span></a>
		<a rel="prev" href={keyed(prevScale)} aria-label={prevScale.name}>‹</a>
	{/if}
{/snippet}
{#snippet rail()}
	{#each families as f}
		<h2 lang="en">{f}</h2>
		<ul lang="en">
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
</style>
