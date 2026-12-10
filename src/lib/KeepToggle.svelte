<script>
	// ☆ Keep: a library entry as a favourite, a bookmark on this device
	import { icon } from "#lib/ui/icons.js";
	import { ui } from "#lib/i18n/index.js";
	import { subscribe, add, remove } from "#lib/store/favourites.js";
	let { id, notes = [], name, extra = {} } = $props();
	let kept = $state(false);
	$effect(() => subscribe((s) => (kept = !!s[id])));
	const toggle = () => (kept ? remove(id) : add(id, { notes, ...extra }));
</script>

<p><button type="button" name="keep" aria-pressed={kept} aria-label={ui("keep_entry", { name })} title={ui("keep_entry", { name })} onclick={toggle}
	>{@html icon("star")}<span>{ui("keep")}</span></button
></p>

<style>
	button {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		min-height: 2.75rem;
		padding: 0 var(--space-4) 0 var(--space-3);
		border: 0;
		border-radius: 99rem;
		background: var(--color-bg-2);
		color: inherit;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}
	button[aria-pressed="true"] :global(svg) {
		fill: var(--color-hint, gold);
		stroke: var(--color-hint-deep, orange);
	}
</style>
