<script>
	import { pathSteps } from "#lib/content.js";
	import { subscribe, reset } from "#lib/store/progress.js";
	import { makeCode, useCode } from "#lib/store/code.js";

	let progress = $state(null);
	$effect(() => subscribe((s) => (progress = s)));
	const total = pathSteps().length;
	const done = $derived(progress ? pathSteps().filter((p) => progress.steps[p.path]?.done).length : 0);
	const code = $derived(progress ? makeCode(progress) : "");

	// a link can carry a code: /progress#A2B4-…
	let entry = $state("");
	$effect(() => {
		if (location.hash.length > 2) entry = decodeURIComponent(location.hash.slice(1));
	});
	const link = $derived(code && location.origin + location.pathname + "#" + code);
	let said = $state("");
	function enter(e) {
		e.preventDefault();
		const got = useCode(entry);
		said = got ? `Done. ${got.done.length} steps added.` : "That isn't a code. Check the letters?";
		if (got) entry = "";
	}
	let copied = $state(false);
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(link);
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch (e) {}
	};
	const forget = () => confirm("Forget every step on this device?") && reset();
</script>

<p><meter min="0" max={total} value={done}></meter> {done} of {total} steps done, kept on this device.</p>

{#if done}
<h2>Your save code</h2>
<p>Write it down, or open the link on another phone to carry on there.</p>
<p><output>{code}</output> <button type="button" onclick={copy}>{copied ? "Copied" : "Copy link"}</button></p>
{/if}

<h2>Have a code?</h2>
<form onsubmit={enter}>
	<input name="code" bind:value={entry} placeholder="A2B4-…" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Save code" />
	<button type="submit">Use it</button>
</form>
{#if said}<p role="status">{said}</p>{/if}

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
	output {
		font: 600 1.4rem/1 ui-monospace, monospace;
		letter-spacing: 0.08em;
		word-break: break-all;
	}
	form {
		display: flex;
		gap: 0.4rem;
	}
	input {
		flex: 1;
		min-width: 0;
		min-height: 2.75rem;
		padding: 0 0.8rem;
		border: 1px solid var(--color-bg-2);
		border-radius: var(--radius);
		background: var(--color-surface);
		color: inherit;
		font: 600 1.1rem ui-monospace, monospace;
		text-transform: uppercase;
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
	form button {
		background: var(--color-accent);
		color: var(--color-on-accent);
	}
</style>
