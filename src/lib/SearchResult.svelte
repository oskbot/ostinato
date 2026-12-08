<script>
	// one search result: what it is, its name and a line under it, a link to its page.
	// Things you can hear get ▶ and ⋯ beside them (<entry-card>). Used by /search and the menu.
	import { resolve } from "$app/paths";
	import { TYPES } from "#lib/search.js";
	import { ui } from "#lib/i18n/index.js";

	let { r } = $props();
	const label = Object.fromEntries(TYPES);
	const href = $derived(resolve(r.href.split("?")[0]) + (r.href.includes("?") ? "?" + r.href.split("?")[1] : ""));
</script>

{#snippet link()}<a {href}><small>{r.kind ? ui("search_chord_kind") : label[r.type].replace(/s$/, "")}</small> <strong>{r.title}</strong>{#if r.sub}<span>{r.sub}</span>{/if}</a>{/snippet}
{#if r.midi}
	<entry-card notes={r.midi.join(" ")} gap={r.gap || undefined} label={r.title}>{@render link()}</entry-card>
{:else}
	{@render link()}
{/if}

<style>
	/* one row each: what it is and its name, ▶ and ⋯ on the right */
	entry-card {
		flex-direction: row;
		align-items: center;
		background: var(--color-surface);
		color: var(--color-text);
		border: 1px solid var(--color-bg-2);
	}
	entry-card > :global([name="actions"]) {
		padding: 0 0.3rem 0 0;
	}
	a {
		display: grid;
		gap: 0.1rem;
		min-width: 0;
		min-height: 2.75rem;
		padding: 0.7rem 0.9rem !important;
		border-radius: var(--radius);
		color: inherit;
		text-decoration: none;
	}
	a:not(entry-card > a) {
		background: var(--color-surface);
		border: 1px solid var(--color-bg-2);
	}
	small {
		color: var(--color-text-info);
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}
	strong {
		font-size: 1.2rem;
		overflow-wrap: anywhere;
	}
	span {
		color: var(--color-text-info);
		overflow-wrap: anywhere;
	}
</style>
