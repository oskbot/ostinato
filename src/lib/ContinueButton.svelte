<script>
	import { resolve } from "$app/paths";
	import { continueStep, tidyTitle } from "#lib/content.js";
	import { subscribe } from "#lib/store/progress.js";

	/** where a newcomer starts */
	let { start = "/ex/intro/001-make-a-sound", label = "Start: make a sound" } = $props();
	let progress = $state(null);
	$effect(() => subscribe((s) => (progress = s)));
	const next = $derived(progress && continueStep(progress));
</script>

{#if next}
	<a class="start" href={resolve(`/${next.path}`)}><small>Pick up where you left off</small>{tidyTitle(next.title)}</a>
{:else}
	<a class="start" href={resolve(start)}>{label}</a>
{/if}
