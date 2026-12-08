<script>
	import { resolve } from "$app/paths";
	import { continueStep, tidyTitle } from "#lib/content.js";
	import { subscribe } from "#lib/store/progress.js";
	import { ui, pageLang } from "#lib/i18n/index.js";

	/** where a newcomer starts */
	let { start = "/ex/intro/001-make-a-sound", label = ui("start_sound") } = $props();
	let progress = $state(null);
	$effect(() => subscribe((s) => (progress = s)));
	const next = $derived(progress && continueStep(progress));
</script>

{#if next}
	<a class="start" href={resolve(`/${next.path}`)} lang={pageLang()} data-ui="box"><small>{ui("pick_up")}</small><span lang="en">{tidyTitle(next.title)}</span></a>
{:else}
	<a class="start" href={resolve(start)} lang={pageLang()} data-ui="box">{label}</a>
{/if}
