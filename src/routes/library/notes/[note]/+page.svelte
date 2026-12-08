<script>
	import { resolve } from "$app/paths";
	import { NOTES, noteById } from "#lib/music/notes.js";
	import { chordsOnRoot } from "#lib/music/library.js";
	import { kindById } from "#lib/music/kinds.js";
	import { SCALES } from "#lib/music/scales.js";
	import { pretty } from "#lib/music/chords.js";
	import { noteName, SYSTEMS } from "#lib/music/names.js";
	import { ui, named } from "#lib/i18n/index.js";
	let { data } = $props();
	const note = $derived(noteById(data.note));
	const title = $derived(note.spellings.map(pretty).join(" / "));
	const chords = $derived(chordsOnRoot(note.name));
	const everyday = $derived(SCALES.filter((s) => s.family === "Everyday" && s.id !== "chromatic"));
	const rest = $derived(SCALES.filter((s) => !everyday.includes(s)));
	const scaleHref = (s) => resolve(`/library/scales/${s.id}`) + `?key=${encodeURIComponent(note.name)}`;
	const play = (midi, gap) => document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi, gap, duration: 1400 } }));
	const i = $derived(NOTES.indexOf(note));
</script>

<svelte:head>
	<title>{title} · ostinato</title>
	<meta property="og:title" content={title} />
	<meta name="description" content={note.where} />
	<meta name="ostinato:notes" content={note.name} />
</svelte:head>

<h1>{title}</h1>
<p name="mood">{ui("kind_note")} · {SYSTEMS.map((s) => noteName(note.spellings[0], s)).join(" · ")}</p>

<h2>{ui("note_where")}</h2>
<key-map notes={note.midi} from="C" octaves="1" play="chord"></key-map>
<p lang="en">{note.where}</p>
<menu data-plays>
	<button type="button" onclick={() => play([note.midi], 0)}>▶ {ui("hear_it")}</button>
	<button type="button" onclick={() => play([note.midi - 12, note.midi, note.midi + 12], 500)}>{ui("note_octaves")}</button>
</menu>

<h2>{ui("note_names")}</h2>
<p name="note">{ui("note_names_about")}</p>
<table>
	<tbody>
		{#each SYSTEMS as s}
			<tr><th scope="row">{ui(`note_system_${s}`)}</th><td>{note.spellings.map((n) => noteName(n, s)).join(" / ")}</td></tr>
		{/each}
	</tbody>
</table>

<h2>{ui("note_chords", { note: named(note.name) })}</h2>
<ul name="chips">
	{#each chords as c}<li><a href={resolve(`/library/chords/${c.slug}`)}>{named(c.symbol)} <small lang="en">{kindById(c.kind).name.toLowerCase()}</small></a></li>{/each}
</ul>

<h2>{ui("note_scales", { note: named(note.name) })}</h2>
<ul name="chips">
	{#each everyday as s}<li lang="en"><a href={scaleHref(s)}>{named(note.name)} {s.name.toLowerCase()}</a></li>{/each}
</ul>
<details>
	<summary>{ui("note_all_scales", { n: SCALES.length })}</summary>
	<ul name="chips">
		{#each rest as s}<li lang="en"><a href={scaleHref(s)}>{named(note.name)} {s.name.toLowerCase()}</a></li>{/each}
	</ul>
</details>

<nav aria-label={ui("nav_notes")}>
	<a href={resolve(`/library/notes/${NOTES.at(i - 1).id}`)}>‹ {pretty(NOTES.at(i - 1).name)}</a>
	<a href={resolve(`/library/notes/${NOTES[(i + 1) % 12].id}`)}>{pretty(NOTES[(i + 1) % 12].name)} ›</a>
</nav>

<style>
	h1 {
		margin-bottom: 0;
		font-size: 3rem;
	}
	[name="mood"] {
		margin-top: 0.2rem;
		color: var(--color-text-info);
		font-size: 1.1rem;
	}
	[name="note"] {
		color: var(--color-text-info);
		font-size: 0.9rem;
	}
	menu {
		display: flex;
		gap: 0.5rem;
		padding: 0;
		margin: 0 0 1rem;
	}
	menu button {
		flex: 1;
		min-height: 3rem;
		border: 0;
		border-radius: var(--radius);
		background: var(--color-accent);
		color: var(--color-on-accent, white);
		font: inherit;
		font-weight: 600;
	}
	menu button + button {
		background: var(--color-bg-2);
		color: inherit;
	}
	table {
		border-collapse: collapse;
	}
	th,
	td {
		padding: 0.4rem 1rem 0.4rem 0;
		text-align: left;
	}
	th {
		font-weight: normal;
		color: var(--color-text-info);
	}
	td {
		font-size: 1.3rem;
		font-weight: 600;
	}
	[name="chips"] {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		padding: 0;
		list-style: none;
	}
	[name="chips"] a {
		display: flex;
		align-items: baseline;
		gap: 0.35rem;
		min-height: 2.75rem;
		box-sizing: border-box;
		padding: 0.7rem 0.9rem 0;
		border-radius: 99rem;
		background: var(--color-bg-2);
		color: inherit;
		text-decoration: none;
		font-weight: 600;
	}
	[name="chips"] small {
		font-weight: normal;
		color: var(--color-text-info);
	}
	details {
		margin-top: 0.6rem;
	}
	summary {
		padding: 0.7rem 0;
		font-weight: 600;
		cursor: pointer;
	}
	nav {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		margin-top: 2rem;
	}
	nav a {
		display: flex;
		align-items: center;
		min-height: 2.75rem;
		padding: 0 0.9rem;
		border-radius: var(--radius);
		background: var(--color-bg-2);
		color: inherit;
		text-decoration: none;
		font-weight: 600;
	}
</style>
