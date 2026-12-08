<script>
	import { pathSteps } from "#lib/content.js";
	import { subscribe, reset } from "#lib/store/progress.js";
	import Found from "#lib/Found.svelte";

	let progress = $state(null);
	$effect(() => subscribe((s) => (progress = s)));
	const total = pathSteps().length;
	const done = $derived(progress ? pathSteps().filter((p) => progress.steps[p.path]?.done).length : 0);
	const forget = () => confirm("Forget every step on this device?") && reset();
</script>

<p><meter min="0" max={total} value={done}></meter> {done} of {total} steps done, kept on this device.</p>

<Found />

{#if done}<p class="over"><button type="button" onclick={forget}>Start over</button></p>{/if}

<style>
	.over {
		margin-top: 3rem;
	}
	meter {
		width: 100%;
		display: block;
		margin-bottom: 0.3rem;
	}
	button {
		min-height: 2.75rem;
		padding: 0 1rem;
		border: 0;
		border-radius: var(--radius);
		background: var(--color-bg-2);
		color: inherit;
		font: inherit;
		font-weight: 600;
	}
</style>
