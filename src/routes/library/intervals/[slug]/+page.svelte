<script>
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { onMount } from "svelte";
	import { INTERVALS, intervalById, intervalNotes } from "#lib/music/intervals.js";
	import { ROOTS } from "#lib/music/scales.js";
	import { nextFourth } from "#lib/music/practice.js";
	import { chordBySlug } from "#lib/music/library.js";
	import KeepToggle from "#lib/KeepToggle.svelte";
	import { ui, named } from "#lib/i18n/index.js";
	import Shell from "#lib/Shell.svelte";
	let { data } = $props();
	let root = $state("C");
	const setKeyUrl = (r) => {
		const u = new URL(location.href);
		r === "C" ? u.searchParams.delete("key") : u.searchParams.set("key", r);
		history.replaceState(history.state, "", u);
	};
	const pickRoot = (r) => {
		root = r;
		setKeyUrl(r);
		document.dispatchEvent(new CustomEvent("root:change", { detail: { root: r } }));
	};
	onMount(() => {
		const k = page.url.searchParams.get("key");
		if (ROOTS.includes(k)) root = k;
		const on = (e) => {
			if (ROOTS.includes(e.detail?.root) && e.detail.root !== root) {
				root = e.detail.root;
				setKeyUrl(e.detail.root);
			}
		};
		document.addEventListener("root:change", on);
		return () => document.removeEventListener("root:change", on);
	});
	const iv = $derived(intervalById(data.slug));
	const n = $derived(intervalNotes(iv, root));
	const i = $derived(INTERVALS.indexOf(iv));
	// the same distance from another root (a fourth up), so the ear learns the size, not the keys
	const otherRoot = $derived(nextFourth(root));
	const other = $derived(intervalNotes(iv, otherRoot));
	const chords = $derived((iv.inChords || []).map((s) => chordBySlug(s)).filter(Boolean));
	const play = (midi, gap) => document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi, gap, duration: 1400 } }));
	const names = (x) => x.names.map((n) => named(n)).join(" ");
	const keyed = (x) => resolve(`/library/intervals/${x.id}`) + (root === "C" ? "" : `?key=${encodeURIComponent(root)}`);
</script>

<svelte:head>
	<title>{iv.name} · ostinato</title>
	<meta property="og:title" content={iv.name} />
	<meta name="description" content="{iv.mood[0].toUpperCase() + iv.mood.slice(1)}. {iv.about}" />
	<meta name="ostinato:notes" content={n.names.join(" ")} />
</svelte:head>

<Shell shell="entry" label={ui("one_interval")} title={iv.name} titleLang="en" line={iv.mood} lineLang="en" nextLabel={ui("other_intervals")} railLabel={ui("nav_intervals")}>
	<fieldset>
		<legend>{ui("key")}</legend>
		{#each ROOTS as r}
			<button type="button" data-ui="box" aria-pressed={r === root} onclick={() => pickRoot(r)}>{named(r)}</button>
		{/each}
	</fieldset>
	<key-map notes={n.names.join(" ")} marks="from {iv.short}" octaves="2" play="notes" loop="off"></key-map>
	<menu class="hear" data-plays>
		<button type="button" onclick={() => play(n.midi, 450)}>{ui("apart")}</button>
		<button type="button" onclick={() => play(n.midi, 0)}>{ui("together")}</button>
		<loop-toggle notes={n.midi.join(" ")} gap="450" label="{named(root)} {iv.name.toLowerCase()}"></loop-toggle>
	</menu>

	<tone-shift notes={n.midi.join(" ")} selected="1" base="../.."></tone-shift>

	<KeepToggle id="interval:{iv.id}" notes={n.midi} name="{named(root)} {iv.name.toLowerCase()}" extra={{ root }} />

	{#key iv.id}
		<quest-list title={ui("your_turn")}>
			<quest-item type="sequence" quest-id="iv-{iv.id}-root" notes={n.sharps.join(" ")}>{ui("quest_from_c", { c: named(root), notes: names(n) })}</quest-item>
			<quest-item type="sequence" quest-id="iv-{iv.id}-other" notes={other.sharps.join(" ")}>{ui("quest_same_from_f", { f: named(otherRoot), notes: names(other) })}</quest-item>
			<quest-practice kind="interval" id={iv.id} {root}></quest-practice>
		</quest-list>
	{/key}

	<p lang="en">{iv.about}</p>

	{#if chords.length}
		<h2>{ui("in_chords")}</h2>
		<ul class="chips">
			{#each chords as c}<li><a href={resolve(`/library/chords/${c.slug}`)}>{named(c.symbol)}</a></li>{/each}
		</ul>
	{/if}

	{#snippet next()}
		{#if INTERVALS[i + 1]}<a rel="next" href={keyed(INTERVALS[i + 1])}><span lang="en">{INTERVALS[i + 1].name} ›</span></a>{/if}
		{#if INTERVALS[i - 1]}<a rel="prev" href={keyed(INTERVALS[i - 1])} aria-label={INTERVALS[i - 1].name}>‹</a>{/if}
	{/snippet}
	{#snippet rail()}
		<h2>{ui("nav_intervals")}</h2>
		<ul lang="en">
			{#each INTERVALS as x}<li><a href={keyed(x)} aria-current={x === iv ? "page" : undefined}>{x.name}</a></li>{/each}
		</ul>
	{/snippet}
</Shell>

<style>
	fieldset {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		min-inline-size: 0;
		gap: 0.35rem;
		padding: 0;
		margin: 0.4rem 0 0.8rem;
		border: 0;
	}
	@media (min-width: 40rem) {
		fieldset {
			grid-template-columns: repeat(12, minmax(0, 1fr));
		}
	}
	legend {
		padding: 0;
		margin-bottom: 0.3rem;
		font-size: 0.8rem;
		color: var(--color-text-info);
	}
	fieldset button {
		min-width: 0;
		min-height: 2.75rem;
		border: 0;
		border-radius: 99rem;
		background: var(--color-bg-2);
		font: inherit;
		font-weight: 600;
		color: inherit;
		cursor: pointer;
	}
	fieldset button[aria-pressed="true"] {
		background: var(--color-text);
		color: var(--color-bg);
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
</style>
