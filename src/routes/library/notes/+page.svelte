<script>
	import Shell from "#lib/Shell.svelte";
	import { resolve } from "$app/paths";
	import { NOTES } from "#lib/music/notes.js";
	import { pretty } from "#lib/music/chords.js";
	import { noteName } from "#lib/music/names.js";
	import { ui } from "#lib/i18n/index.js";
	const names = (n) => [...new Set(n.spellings.flatMap((s) => [noteName(s, "german"), noteName(s, "solfege")]))].join(" · ");
</script>

<svelte:head>
	<title>{ui("nav_notes")} · ostinato</title>
	<meta property="og:title" content={ui("nav_notes")} />
	<meta name="description" content={ui("notes_about")} />
</svelte:head>

<Shell shell="index" label={ui("nav_library")} title={ui("nav_notes")} line={ui("notes_intro")}>

<ul>
	{#each NOTES as n}
		<li>
			<entry-card notes={n.midi} label={n.spellings.map(pretty).join(" / ")}
				><a href={resolve(`/library/notes/${n.id}`)} data-black={n.black ? "" : undefined}><strong>{n.spellings.map(pretty).join(" / ")}</strong><small>{names(n)}</small></a></entry-card
			>
		</li>
	{/each}
</ul>

</Shell>

<style>
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
		gap: var(--space-2);
		padding: 0;
		list-style: none;
	}
	a {
		display: flex;
		flex-direction: column;
		padding: var(--space-3) var(--space-3) 2.6rem; /* geometry: room for the play button */
		border-radius: var(--radius);
		background: var(--color-surface, white);
		box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08);
		color: inherit;
		text-decoration: none;
	}
	a[data-black] {
		background: var(--color-bg-2);
	}
	strong {
		font-size: 1.6rem;
	}
	small {
		color: var(--color-text-info);
	}
</style>
