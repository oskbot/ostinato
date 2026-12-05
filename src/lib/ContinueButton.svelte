<script>
	import { resolve } from "$app/paths";
	import { continueStep, tidyTitle } from "#lib/content.js";
	import { subscribe } from "#lib/store/progress.js";

	/** where a newcomer starts */
	let { start = "/ex/practice/001-triad-c-major", label = "Start with your first chord" } = $props();
	let progress = $state(null);
	$effect(() => subscribe((s) => (progress = s)));
	const next = $derived(progress && continueStep(progress));
</script>

{#if next}
	<a class="start" href={resolve(`/${next.path}`)}><small>Pick up where you left off</small>{tidyTitle(next.title)}</a>
{:else}
	<a class="start" href={resolve(start)}>{label}</a>
{/if}
