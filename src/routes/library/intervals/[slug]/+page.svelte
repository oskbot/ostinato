<script>
	import { resolve } from "$app/paths";
	import { INTERVALS, intervalById, intervalNotes } from "#lib/music/intervals.js";
	import KeyPicker from "#lib/KeyPicker.svelte";
	import { nextFourth } from "#lib/music/practice.js";
	import { chordBySlug } from "#lib/music/library.js";
	import KeepToggle from "#lib/KeepToggle.svelte";
	import { ui, named } from "#lib/i18n/index.js";
	import Shell from "#lib/Shell.svelte";
	let { data } = $props();
	let root = $state("C");
	const iv = $derived(intervalById(data.slug));
	const n = $derived(intervalNotes(iv, root));
	const i = $derived(INTERVALS.indexOf(iv));
	// the same distance from another root (a fourth up), so the ear learns the size, not the keys
	const otherRoot = $derived(nextFourth(root));
	const other = $derived(intervalNotes(iv, otherRoot));
	const chords = $derived((iv.inChords || []).map((s) => chordBySlug(s)).filter(Boolean));
	// a loop one of these buttons took over follows the page: another key, another notes, from its next pass
	const by = {};
	let last = null; // [what it plays now, gap], not state: only a change of notes sends
	const send = (midi, gap, follow) => document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi, gap, duration: 1400, by, follow } }));
	const play = (what, gap) => ((last = [what, gap]), send(what(), gap, false));
	$effect(() => {
		n.midi;
		if (last) send(last[0](), last[1], true);
	});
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
	<KeyPicker bind:root />
	<key-map notes={n.names.join(" ")} marks="from {iv.short}" octaves="2" play="notes" loop="off"></key-map>
	<menu class="hear" data-plays>
		<button type="button" onclick={() => play(() => n.midi, 450)}>{ui("apart")}</button>
		<button type="button" onclick={() => play(() => n.midi, 0)}>{ui("together")}</button>
		<loop-toggle notes={n.midi.join(" ")} gap="450" label="{named(root)} {iv.name.toLowerCase()}"></loop-toggle>
	</menu>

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
	.hear {
		display: flex;
		gap: var(--space-2);
		padding: 0;
		margin: 0 0 var(--space-4);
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
		gap: var(--space-2);
		padding: 0;
		list-style: none;
	}
	.chips a {
		display: flex;
		align-items: center;
		min-height: 2.75rem;
		padding: 0 var(--space-4);
		border-radius: 99rem;
		background: var(--color-bg-2);
		color: inherit;
		text-decoration: none;
		font-weight: 600;
	}
</style>
