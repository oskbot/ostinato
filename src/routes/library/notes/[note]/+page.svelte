<script>
	import { resolve } from "$app/paths";
	import { NOTES, noteById } from "#lib/music/notes.js";
	import { chordsOnRoot } from "#lib/music/library.js";
	import { kindById } from "#lib/music/kinds.js";
	import { SCALES } from "#lib/music/scales.js";
	import { pretty } from "#lib/music/chords.js";
	import { noteName, SYSTEMS } from "#lib/music/names.js";
	import { ui, named } from "#lib/i18n/index.js";
	import Shell from "#lib/Shell.svelte";
	let { data } = $props();
	const note = $derived(noteById(data.note));
	const title = $derived(note.spellings.map(pretty).join(" / "));
	const chords = $derived(chordsOnRoot(note.name));
	const everyday = $derived(SCALES.filter((s) => s.family === "Everyday" && s.id !== "chromatic"));
	const rest = $derived(SCALES.filter((s) => !everyday.includes(s)));
	const scaleHref = (s) => resolve(`/library/scales/${s.id}`) + `?key=${encodeURIComponent(note.name)}`;
	// a loop one of these buttons took over follows the page: another key, another notes, from its next pass
	const by = {};
	let last = null; // [what it plays now, gap], not state: only a change of notes sends
	const send = (midi, gap, follow) => document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi, gap, duration: 1400, by, follow } }));
	const play = (what, gap) => ((last = [what, gap]), send(what(), gap, false));
	$effect(() => {
		note.midi;
		if (last) send(last[0](), last[1], true);
	});
	const i = $derived(NOTES.indexOf(note));
</script>

<svelte:head>
	<title>{title} · ostinato</title>
	<meta property="og:title" content={title} />
	<meta name="description" content={note.where} />
	<meta name="ostinato:notes" content={note.name} />
</svelte:head>

<Shell shell="entry" label={ui("one_note")} {title} line={SYSTEMS.map((s) => noteName(note.spellings[0], s)).join(" · ")} nextLabel={ui("nav_notes")} railLabel={ui("nav_notes")}>
<key-map notes={note.midi} from="C" octaves="1" play="chord" loop="off"></key-map>
<menu data-plays>
	<button type="button" onclick={() => play(() => [note.midi], 0)}>▶ {ui("hear_it")}</button>
	<button type="button" onclick={() => play(() => [note.midi - 12, note.midi, note.midi + 12], 500)}>{ui("note_octaves")}</button>
	<loop-toggle notes={note.midi} label={named(note.name)}></loop-toggle>
</menu>

{#key note.id}
	<quest-list title={ui("your_turn")}>
		<quest-item type="pressNoteName" quest-id="note-{note.id}" name={note.name}>{ui("find_note", { note: named(note.name) })}</quest-item>
	</quest-list>
{/key}

<h2>{ui("note_where")}</h2>
<p lang="en">{note.where}</p>

<details>
<summary>{ui("note_names")}</summary>
<p name="note">{ui("note_names_about")}</p>
<table>
	<tbody>
		{#each SYSTEMS as s}
			<tr><th scope="row">{ui(`note_system_${s}`)}</th><td>{note.spellings.map((n) => noteName(n, s)).join(" / ")}</td></tr>
		{/each}
	</tbody>
</table>
</details>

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

{#snippet next()}
	<a rel="next" href={resolve(`/library/notes/${NOTES[(i + 1) % 12].id}`)}>{named(NOTES[(i + 1) % 12].name)} ›</a>
	<a rel="prev" href={resolve(`/library/notes/${NOTES.at(i - 1).id}`)} aria-label={named(NOTES.at(i - 1).name)}>‹</a>
{/snippet}
{#snippet rail()}
	<h2>{ui("nav_notes")}</h2>
	<ul>
		{#each NOTES as x}<li><a href={resolve(`/library/notes/${x.id}`)} aria-current={x === note ? "page" : undefined}>{x.spellings.map((n) => named(n)).join(" / ")}</a></li>{/each}
	</ul>
{/snippet}
</Shell>

<style>
	[name="note"] {
		color: var(--color-text-info);
		font-size: 0.9rem;
	}
	menu {
		display: flex;
		gap: var(--space-2);
		padding: 0;
		margin: 0 0 var(--space-4);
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
		padding: var(--space-2) var(--space-4) var(--space-2) 0;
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
		gap: var(--space-2);
		padding: 0;
		list-style: none;
	}
	[name="chips"] a {
		display: flex;
		align-items: baseline;
		gap: var(--space-1);
		min-height: 2.75rem;
		box-sizing: border-box;
		padding: var(--space-3) var(--space-4) 0;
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
		margin-top: var(--space-2);
	}
	summary {
		padding: var(--space-3) 0;
		font-weight: 600;
		cursor: pointer;
	}
</style>
