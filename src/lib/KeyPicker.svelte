<script>
	// the Key picker: twelve roots, the pick in the link (?key=, none for C) and told to the page by root:change
	import { page } from "$app/state";
	import { onMount } from "svelte";
	import { ROOTS } from "#lib/music/scales.js";
	import { ui, named } from "#lib/i18n/index.js";
	// fit turns any spelling into one of roots (a minor kind's C# for Db)
	let { root = $bindable("C"), roots = ROOTS, fit = (r) => (ROOTS.includes(r) ? r : null) } = $props();
	const setKeyUrl = (r) => {
		const u = new URL(location.href);
		r === "C" ? u.searchParams.delete("key") : u.searchParams.set("key", r);
		history.replaceState(history.state, "", u);
	};
	const pick = (r) => {
		root = r;
		setKeyUrl(r);
		document.dispatchEvent(new CustomEvent("root:change", { detail: { root: r } }));
	};
	onMount(() => {
		const k = page.url.searchParams.get("key");
		if (k && fit(k)) root = fit(k);
		const on = (e) => {
			const next = e.detail?.root && fit(e.detail.root);
			if (next && next !== root) {
				root = next;
				setKeyUrl(next);
			}
		};
		document.addEventListener("root:change", on);
		return () => document.removeEventListener("root:change", on);
	});
</script>

<fieldset>
	<legend>{ui("key")}</legend>
	{#each roots as r}
		<button type="button" data-ui="box" aria-pressed={r === root} onclick={() => pick(r)}>{named(r)}</button>
	{/each}
</fieldset>

<style>
	fieldset {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		min-inline-size: 0;
		gap: 0.35rem;
		padding: 0;
		margin: 0.4rem 0 0.8rem;
		border: 0;
	}
	@media (min-width: 40rem) {
		fieldset {
			grid-template-columns: repeat(12, minmax(0, 1fr));
		}
	}
	legend {
		padding: 0;
		margin-bottom: 0.3rem;
		font-size: 0.8rem;
		color: var(--color-text-info);
	}
	button {
		min-width: 0;
		min-height: 2.75rem;
		border: 0;
		border-radius: 99rem;
		background: var(--color-bg-2);
		font: inherit;
		font-weight: 600;
		color: inherit;
		cursor: pointer;
	}
	button[aria-pressed="true"] {
		background: var(--color-text);
		color: var(--color-bg);
	}
</style>
