<script>
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { goto } from "$app/navigation";
	import { onMount, tick } from "svelte";
	import { search, TYPES } from "#lib/search.js";
	import { pages, stageOf, tidyTitle } from "#lib/content.js";

	// lessons and pages: English ones, each with where it sits in the path
	const docs = pages
		.filter((p) => p.path && !/^(de|fr)\//.test(p.path))
		.map((p) => {
			const stage = stageOf(p.path);
			return { type: stage ? "lesson" : "page", title: tidyTitle(p.title), sub: stage?.title || p.description || "", href: "/" + p.path, text: [p.description, p.path.split("/").join(" ")].join(" ") };
		});

	let query = $state("");
	let type = $state("");
	let system = $state("letters");
	let input;
	// the url holds the search, so it can be shared, bookmarked and gone back to
	onMount(async () => {
		const u = page.url.searchParams;
		query = u.get("query") || "";
		type = TYPES.some(([t]) => t === u.get("type")) ? u.get("type") : "";
		const { systemFor } = await import("#lib/store/names.js");
		system = systemFor("en");
		await tick();
		if (!query) input?.focus();
	});
	const all = $derived(search(query, { system, docs, limit: 200 }));
	const shown = $derived(type ? all.filter((r) => r.type === type) : all.slice(0, 60));
	const count = (t) => all.filter((r) => r.type === t).length;
	const keep = () => {
		const p = new URLSearchParams();
		if (query.trim()) p.set("query", query.trim());
		if (type) p.set("type", type);
		goto(resolve("/search") + (p.size ? "?" + p : ""), { replaceState: true, keepFocus: true, noScroll: true });
	};
	const label = Object.fromEntries(TYPES);
</script>

<svelte:head>
	<title>{query ? `${query} · ` : ""}Search · ostinato</title>
	<meta property="og:title" content="Search" />
	<meta name="description" content="Find a lesson, chord, scale, interval or note, in any note names." />
</svelte:head>

<h1>Search</h1>
<form role="search" onsubmit={(e) => (e.preventDefault(), keep())}>
	<input bind:this={input} type="search" name="query" bind:value={query} oninput={keep} placeholder="C major, do, pentatonic…" aria-label="Search" autocomplete="off" enterkeyhint="search" />
	<fieldset>
		<legend>Show</legend>
		<button type="button" aria-pressed={!type} onclick={() => ((type = ""), keep())}>All</button>
		{#each TYPES as [t, name]}
			{#if !query || count(t)}
				<button type="button" aria-pressed={type === t} onclick={() => ((type = t), keep())}>{name}{#if query}&nbsp;<small>{count(t)}</small>{/if}</button>
			{/if}
		{/each}
	</fieldset>
</form>

{#if query.trim()}
	<p aria-live="polite">{shown.length ? `${type ? count(type) : all.length} found` : "Nothing found. Try a note name, a chord like Am, or part of a word."}</p>
	<ul>
		{#each shown as r (r.href + r.title)}
			{@const href = resolve(r.href.split("?")[0]) + (r.href.includes("?") ? "?" + r.href.split("?")[1] : "")}
			<li>
				{#if r.midi}
					<entry-card notes={r.midi.join(" ")} gap={r.gap || undefined} label={r.title}
						><a {href}><small>{label[r.type].replace(/s$/, "")}</small> <strong>{r.title}</strong>{#if r.sub}<span>{r.sub}</span>{/if}</a></entry-card
					>
				{:else}
					<a {href}><small>{label[r.type].replace(/s$/, "")}</small> <strong>{r.title}</strong>{#if r.sub}<span>{r.sub}</span>{/if}</a>
				{/if}
			</li>
		{/each}
	</ul>
{/if}

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	input {
		width: 100%;
		min-height: 3rem;
		padding: 0 1rem;
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		background: var(--color-surface);
		color: inherit;
		font: inherit;
		font-size: 1.15rem;
	}
	fieldset {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin: 0;
		padding: 0;
		border: 0;
	}
	legend {
		position: absolute;
		clip-path: inset(50%);
	}
	fieldset button {
		min-height: 2.75rem;
		padding: 0 0.9rem;
		border: 1px solid var(--color-border);
		border-radius: 2rem;
		background: transparent;
		color: inherit;
		font: inherit;
	}
	fieldset button[aria-pressed="true"] {
		background: var(--color-text);
		border-color: var(--color-text);
		color: var(--color-bg);
	}
	ul {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		padding: 0;
		list-style: none;
	}
	/* one row each: what it is and its name, ▶ and ⋯ on the right */
	li > :global(entry-card) {
		flex-direction: row;
		align-items: center;
		background: var(--color-surface);
		color: var(--color-text);
		border: 1px solid var(--color-bg-2);
	}
	li > :global(entry-card > [name="actions"]) {
		padding: 0 0.3rem 0 0;
	}
	li > a,
	li :global(entry-card > a) {
		display: grid;
		gap: 0.1rem;
		min-width: 0;
		padding: 0.7rem 0.9rem !important;
		border-radius: var(--radius);
		color: inherit;
		text-decoration: none;
	}
	li > a {
		background: var(--color-surface);
		border: 1px solid var(--color-bg-2);
	}
	li small {
		color: var(--color-text-info);
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}
	li strong {
		font-size: 1.2rem;
	}
	li span {
		color: var(--color-text-info);
	}
</style>
