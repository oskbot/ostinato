<script>
	import { resolve } from "$app/paths";
	import { subscribe } from "#lib/store/progress.js";
	import Path from "#lib/Path.svelte";
	import { ui, pageLang } from "#lib/i18n/index.js";

	// a first visit is one button; once you've begun, home is the road
	let progress = $state(null);
	$effect(() => subscribe((s) => (progress = s)));
	const begun = $derived(progress && Object.keys(progress.steps).length > 0);
</script>

{#if begun}
	<Path />
{:else}
	<a class="start first" href={resolve("/ex/intro/001-make-a-sound")} lang={pageLang()} data-ui="box">{ui("start_learning")}</a>
{/if}

<style>
	/* first visit: the one thing to do, big, in the middle */
	.start.first {
		max-width: 24rem;
		margin-inline: auto;
		padding: 1.4rem 1rem;
		font-size: 1.5rem;
	}
</style>
