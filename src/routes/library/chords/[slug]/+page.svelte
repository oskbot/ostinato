<script>
	import { resolve } from "$app/paths";
	import { chordBySlug, chordsOfKind } from "#lib/music/library.js";
	import { kindById } from "#lib/music/kinds.js";
	import { ui, named } from "#lib/i18n/index.js";
	import ChordKind from "#lib/ChordKind.svelte";
	import { pages, tidyTitle } from "#lib/content.js";
	import KeepToggle from "#lib/KeepToggle.svelte";
	import Shell from "#lib/Shell.svelte";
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
	{@const before = chords.at(i - 1)}
	{@const after = chords[(i + 1) % 12]}
	<Shell shell="entry" label={ui("one_chord")} title={named(chord.symbol)} line="{named(chord.root)} {chord.quality} · {chord.mood}" lineLang="en" nextLabel={ui("other_chords", { kind: kind.name.toLowerCase() })} railLabel={ui("other_chords", { kind: kind.name.toLowerCase() })}>
		<chord-view name={chord.symbol}></chord-view>

		<KeepToggle id="chord:{chord.slug}" notes={chord.voicing} name={named(chord.symbol)} />

		{#key chord.symbol}
			<quest-list title={ui("your_turn")}>
				<quest-item type="chord" quest-id="lib-{chord.slug}" notes={chord.sharps.join(" ")} window-ms="1200"
					>{ui("quest_together", { notes: chord.notes.map((n) => named(n)).join(" ") })}</quest-item
				>
				<quest-practice kind="chord" id={kind.id} root={chord.root}></quest-practice>
			</quest-list>
		{/key}

		<p lang="en">{chord.about}</p>
		<p><a name="kind" href={resolve(`/library/chords/${kind.id}`)}>{ui("chord_kind_link", { kind: kind.name })} ›</a></p>

		{#if lessons.length}
			<h2>{ui("where_you_meet")}</h2>
			<ul>
				{#each lessons as l}<li lang="en"><a href={resolve(`/${l.path}`)}>{tidyTitle(l.title)}</a></li>{/each}
			</ul>
		{/if}

		{#snippet next()}
			<a rel="next" href={resolve(`/library/chords/${after.slug}`)}>{named(after.symbol)} ›</a>
			<a rel="prev" href={resolve(`/library/chords/${before.slug}`)} aria-label={named(before.symbol)}>‹</a>
		{/snippet}
		{#snippet rail()}
			<h2 lang="en">{kind.name}</h2>
			<ul>
				{#each chords as c}<li><a href={resolve(`/library/chords/${c.slug}`)} aria-current={c === chord ? "page" : undefined}>{named(c.symbol)}</a></li>{/each}
			</ul>
		{/snippet}
	</Shell>
{/if}

<style>
	[name="kind"] {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		font-weight: 600;
	}
	/* a list of links: each one a 44px tap */
	ul:not([name]) > li[lang] > a {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
	}
</style>
