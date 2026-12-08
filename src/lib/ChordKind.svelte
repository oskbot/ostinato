<script>
	// a kind of chord (major seventh, minor…): sound first, then the recipe, its neighbours, all twelve
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { onMount } from "svelte";
	import { KINDS, rootsOf, rootFor, symbolOf, neighbours } from "#lib/music/kinds.js";
	import { chordBySlug, chordsOfKind, lessonsOfKind } from "#lib/music/library.js";
	import { pretty } from "#lib/music/chords.js";
	import { pages, tidyTitle } from "#lib/content.js";
	import { subscribe } from "#lib/store/found.js";
	import { ui, named } from "#lib/i18n/index.js";
	import Shell from "#lib/Shell.svelte";
	let { kind } = $props();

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
		if (k) root = rootFor(kind, k);
		const on = (e) => {
			if (!e.detail?.root) return;
			const next = rootFor(kind, e.detail.root);
			if (next !== root) {
				root = next;
				setKeyUrl(next);
			}
		};
		document.addEventListener("root:change", on);
		return () => document.removeEventListener("root:change", on);
	});
	let mine = $state({});
	$effect(() => subscribe((s) => (mine = s)));

	const chord = $derived(chordBySlug(symbolOf(kind, root).replace("#", "sharp")));
	const near = $derived(neighbours(kind, root));
	const all = $derived(chordsOfKind(kind.id));
	const lessons = $derived(lessonsOfKind(kind.id).map((path) => pages.find((p) => p.path === path)).filter(Boolean));
	const gaps = $derived(kind.steps.slice(1).map((s, i) => s - kind.steps[i]));
	const sign = (sym) => pretty("C" + sym).slice(1).replace("b5", "♭5");
	const keyed = (k, r) => resolve(`/library/chords/${k.id}`) + `?key=${encodeURIComponent(rootFor(k, r))}`;
	const i = $derived(KINDS.indexOf(kind));
</script>

<svelte:head>
	<title>{ui("kind_title", { kind: kind.name })} · ostinato</title>
	<meta property="og:title" content={ui("kind_title", { kind: kind.name })} />
	<meta name="description" content="{kind.mood[0].toUpperCase() + kind.mood.slice(1)}. {kind.about}" />
	<meta name="ostinato:notes" content={chordBySlug(symbolOf(kind, "C")).notes.join(" ")} />
</svelte:head>

{#snippet name()}<span lang="en">{kind.name}</span> <b translate={kind.symbol ? "no" : undefined}>{kind.symbol ? sign(kind.symbol) : named(root)}</b>{/snippet}
<Shell shell="entry" label={ui("search_chord_kind")} title={name} line={kind.mood} lineLang="en" nextLabel={ui("other_kinds")} railLabel={ui("other_kinds")}>

	<fieldset>
		<legend>{ui("key")}</legend>
		{#each rootsOf(kind) as r}
			<button type="button" data-ui="box" aria-pressed={r === root} onclick={() => pickRoot(r)}>{named(r)}</button>
		{/each}
	</fieldset>

	<chord-view name={chord.symbol}></chord-view>
	<p name="written">
		{ui("kind_written", { symbol: kind.symbol ? named(chord.symbol) : `${named(chord.symbol)}, ${ui("kind_letter")}` })}{#if kind.aka.length}, {ui("kind_also", { symbols: kind.aka.map((a) => named(root + a)).join(", ") })}{/if}.
	</p>

	{#key kind.id}
		<quest-list title={ui("your_turn")}>
			<quest-item type="chord" quest-id="kind-{chord.slug}" notes={chord.sharps.join(" ")} window-ms="1200"
				>{ui("quest_together", { notes: chord.notes.map((n) => named(n)).join(" ") })}</quest-item
			>
			<quest-practice kind="chord" id={kind.id} {root}></quest-practice>
		</quest-list>
	{/key}

	<p lang="en">{kind.about}</p>

	<h2>{ui("recipe")}</h2>
	<ol name="recipe">
		{#each kind.recipe as part, n}
			<li>
				<b>{named(chord.notes[n])}</b>
				{#if part.interval}<a lang="en" href={resolve(`/library/intervals/${part.interval}`)}>{part.name}</a>{:else}<span lang="en">{part.name}</span>{/if}
				<small>+{part.steps}</small>
			</li>
		{/each}
	</ol>
	<p name="note">{ui("recipe_count", { steps: gaps.join(" + ") })}</p>

	<h2>{ui("next_to_it")}</h2>
	{#if kind.id === "major" || kind.id === "minor"}
		<tone-shift notes={chord.notes.join(" ")} selected="1" compare={kind.id === "major" ? "lower" : "raise"} base="../.."></tone-shift>
	{/if}
	<p name="note">{ui("next_to_it_about")}</p>
	<ul name="near">
		{#each near as n}<li lang="en"><a href={keyed(n.kind, n.root || root)}>{n.text}</a></li>{/each}
	</ul>

	<h2>{ui("every_key")}</h2>
	<ul name="roots">
		{#each all as c}
			<li><a href={resolve(`/library/chords/${c.slug}`)} aria-current={c === chord ? "true" : undefined} data-found={mine[`chord:${c.slug}`] ? "" : undefined}>{named(c.symbol)}</a></li>
		{/each}
	</ul>

	{#if lessons.length}
		<h2>{ui("where_you_meet")}</h2>
		<ul>
			{#each lessons as l}<li lang="en"><a href={resolve(`/${l.path}`)}>{tidyTitle(l.title)}</a></li>{/each}
		</ul>
	{/if}

	<details>
		<summary>{ui("more_about")}</summary>
		<p lang="en">{kind.more}</p>
	</details>

	{#snippet next()}
		{#if KINDS[i + 1]}<a rel="next" href={keyed(KINDS[i + 1], root)}><span lang="en">{KINDS[i + 1].name} ›</span></a>{/if}
		{#if KINDS[i - 1]}<a rel="prev" href={keyed(KINDS[i - 1], root)} aria-label={KINDS[i - 1].name}>‹</a>{/if}
	{/snippet}
	{#snippet rail()}
		<h2>{ui("other_kinds")}</h2>
		<ul lang="en">
			{#each KINDS as k}<li><a href={keyed(k, root)} aria-current={k === kind ? "page" : undefined}>{k.name}</a></li>{/each}
		</ul>
	{/snippet}
</Shell>

<style>
	/* the kind's symbol beside its name, in the head */
	b {
		color: var(--color-accent);
	}
	[name="written"],
	[name="note"] {
		color: var(--color-text-info);
		font-size: 0.9rem;
	}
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
	}
	fieldset button[aria-pressed="true"] {
		background: var(--color-text);
		color: var(--color-bg);
	}
	[name="recipe"] {
		display: flex;
		gap: 0.4rem;
		padding: 0;
		list-style: none;
	}
	[name="recipe"] li {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.1rem;
		padding: 0.5rem 0.2rem;
		border-radius: var(--radius);
		background: var(--color-surface, white);
		text-align: center;
	}
	[name="recipe"] b {
		font-size: 1.4rem;
	}
	[name="recipe"] a,
	[name="recipe"] span {
		display: flex;
		align-items: center;
		min-height: 2.75rem;
		font-size: 0.85rem;
		line-height: 1.2;
	}
	[name="recipe"] small {
		color: var(--color-text-info);
	}
	[name="near"] {
		display: grid;
		gap: 0.4rem;
		padding: 0;
		list-style: none;
	}
	[name="near"] a {
		display: block;
		padding: 0.7rem 0.9rem;
		border-radius: var(--radius);
		background: var(--color-bg-2);
		color: inherit;
		text-decoration: none;
	}
	[name="roots"] {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(4.2rem, 1fr));
		gap: 0.35rem;
		padding: 0;
		list-style: none;
	}
	[name="roots"] a {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 2.75rem;
		border-radius: var(--radius);
		background: var(--color-bg-2);
		color: var(--color-text-info);
		text-decoration: none;
		font-weight: 600;
	}
	[name="roots"] a[data-found] {
		background: var(--color-surface, white);
		box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08);
		color: inherit;
	}
	[name="roots"] a[aria-current] {
		outline: 2px solid var(--color-accent);
	}
	details {
		margin: 1.5rem 0;
	}
	summary {
		padding: 0.7rem 0;
		font-weight: 600;
		cursor: pointer;
	}
</style>
