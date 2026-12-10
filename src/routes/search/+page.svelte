<script>
	import Shell from "#lib/Shell.svelte";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { goto } from "$app/navigation";
	import { onMount, tick } from "svelte";
	import { search, TYPES } from "#lib/search.js";
	import { searchDocs as docs } from "#lib/content.js";
	import SearchResult from "#lib/SearchResult.svelte";
	import { ui, pageLang } from "#lib/i18n/index.js";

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
		system = systemFor(pageLang());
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
</script>

<svelte:head>
	<title>{query ? `${query} · ` : ""}{ui("search")} · ostinato</title>
	<meta property="og:title" content="Search" />
	<meta name="description" content="Find a lesson, chord, scale, interval or note, in any note names." />
</svelte:head>

<Shell shell="index" label="" title={ui("search")} line="">
<form role="search" onsubmit={(e) => (e.preventDefault(), keep())}>
	<input bind:this={input} type="search" name="query" bind:value={query} oninput={keep} placeholder={ui("search_placeholder")} aria-label={ui("search")} autocomplete="off" enterkeyhint="search" />
	<fieldset>
		<legend>{ui("show")}</legend>
		<button type="button" aria-pressed={!type} onclick={() => ((type = ""), keep())}>{ui("search_all")}</button>
		{#each TYPES as [t]}
			{#if !query || count(t)}
				<button type="button" aria-pressed={type === t} onclick={() => ((type = t), keep())}>{ui(`type_${t}`)}{#if query}&nbsp;<small>{count(t)}</small>{/if}</button>
			{/if}
		{/each}
	</fieldset>
</form>

{#if query.trim()}
	<p aria-live="polite">{shown.length ? ui("search_found", { n: type ? count(type) : all.length }) : ui("search_none_hint")}</p>
	<ul>
		{#each shown as r (r.href + r.title)}
			<li><SearchResult {r} /></li>
		{/each}
	</ul>
{/if}

</Shell>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}
	input {
		width: 100%;
		min-height: 3rem;
		padding: 0 var(--space-4);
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
		gap: var(--space-2);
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
		padding: 0 var(--space-4);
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
		gap: var(--space-2);
		padding: 0;
		list-style: none;
	}
</style>
