<script>
	import { resolve } from "$app/paths";
	import { chordBySlug, chordsOfKind } from "#lib/music/library.js";
	import { kindById } from "#lib/music/kinds.js";
	import { ui, named } from "#lib/i18n/index.js";
	import ChordKind from "#lib/ChordKind.svelte";
	import { pages, tidyTitle } from "#lib/content.js";
	import KeepToggle from "#lib/KeepToggle.svelte";
	let { data } = $props();
	const chord = $derived(data.slug && chordBySlug(data.slug));
	const kind = $derived(kindById(data.kind || chord.kind));
	const lessons = $derived(chord ? chord.lessons.map((path) => pages.find((p) => p.path === path)).filter(Boolean) : []);
	// next and back go round the twelve of its kind
	const chords = $derived(chordsOfKind(kind.id));
	const i = $derived(chords.indexOf(chord));
</script>

<svelte:head>
	{#if chord}
	<title>{ui("chord_title", { name: named(chord.symbol) })} · ostinato</title>
	<meta property="og:title" content={ui("chord_title", { name: named(chord.symbol) })} />
	<meta name="description" content={chord.about} />
	<meta name="ostinato:notes" content={chord.notes.join(" ")} />
	{/if}
</svelte:head>

{#if data.kind}
	<ChordKind {kind} />
{:else}

<chord-view name={chord.symbol}></chord-view>

<KeepToggle id="chord:{chord.slug}" notes={chord.voicing} name={named(chord.symbol)} />

<p lang="en">{chord.about}</p>
<p><a name="kind" href={resolve(`/library/chords/${kind.id}`)}>{ui("chord_kind_link", { kind: kind.name })} ›</a></p>

{#key chord.symbol}
	<quest-list title={ui("your_turn")}>
		<quest-item type="chord" quest-id="lib-{chord.slug}" notes={chord.sharps.join(" ")} window-ms="1200"
			>{ui("quest_together", { notes: chord.notes.map((n) => named(n)).join(" ") })}</quest-item
		>
	</quest-list>
{/key}

{#if lessons.length}
	<h2>{ui("where_you_meet")}</h2>
	<ul>
		{#each lessons as l}<li lang="en"><a href={resolve(`/${l.path}`)}>{tidyTitle(l.title)}</a></li>{/each}
	</ul>
{/if}

<nav aria-label={ui("other_chords", { kind: kind.name.toLowerCase() })}>
	<a href={resolve(`/library/chords/${chords.at(i - 1).slug}`)}>‹ {named(chords.at(i - 1).symbol)}</a>
	<a href={resolve(`/library/chords/${chords[(i + 1) % 12].slug}`)}>{named(chords[(i + 1) % 12].symbol)} ›</a>
</nav>
{/if}

<style>
	[name="kind"] {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		font-weight: 600;
	}
	nav {
		display: flex;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 2rem;
	}
	nav a {
		min-width: 3rem;
		padding: 0.6rem 0.8rem;
		text-align: center;
		border-radius: var(--radius);
		background: var(--color-bg-2);
		color: inherit;
		text-decoration: none;
		font-weight: 600;
	}
</style>
