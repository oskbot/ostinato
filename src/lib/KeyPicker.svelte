<script>
	// the Key picker: one button saying the key, opening the twelve the way the bar opens its tempo; the pick goes in the link (?key=, none for C) and told to the page by root:change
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
	const id = $props.id();
	let pop = $state();
	let open = $state(false);
	// open under the button, kept on screen
	let btn = $state();
	const place = (e) => {
		open = e.newState === "open";
		if (!open) return;
		const r = btn.getBoundingClientRect();
		pop.style.setProperty("--key-top", `${Math.round(r.bottom + 6)}px`);
		pop.style.setProperty("--key-left", `${Math.round(r.left)}px`);
	};
	const pick = (r) => {
		pop?.hidePopover();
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

<div name="key">
	<button type="button" name="open" bind:this={btn} popovertarget="key-{id}" aria-expanded={open}>{ui("key_is", { key: named(root) })}</button>
	<fieldset id="key-{id}" popover bind:this={pop} onbeforetoggle={place}>
		<legend>{ui("key")}</legend>
		{#each roots as r}
			<button type="button" data-ui="box" aria-pressed={r === root} onclick={() => pick(r)}>{named(r)}</button>
		{/each}
	</fieldset>
</div>

<style>
	[name="key"] {
		margin: 0;
	}
	[name="open"] {
		/* a 44px tap, no taller: it sits above the content */
		min-height: 2.5rem;
		padding: 0 var(--space-4);
		line-height: 1.2;
		border: 0;
		border-radius: 99rem;
		background: var(--color-bg-2);
		font: inherit;
		font-weight: 600;
		color: inherit;
		cursor: pointer;
	}
	/* non-modal, like the bar's tempo: under its button, gone on a pick or a tap outside */
	fieldset {
		position: fixed;
		inset: var(--key-top, 4rem) auto auto clamp(0.4rem, var(--key-left, 0.4rem), calc(100vw - min(19rem, 100vw - 0.8rem) - 0.4rem));
		margin: 0;
		padding: var(--space-3);
		width: min(19rem, calc(100vw - 0.8rem));
		box-sizing: border-box;
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		background: var(--color-surface);
		color: var(--color-text);
		box-shadow: 0 0.4rem 1.5rem rgb(0 0 0 / 0.25);
	}
	fieldset:popover-open {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: var(--space-1);
	}
	legend {
		float: left;
		grid-column: 1 / -1;
		padding: 0;
		font-size: 0.8rem;
		color: var(--color-text-info);
	}
	fieldset button {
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
	fieldset button[aria-pressed="true"] {
		background: var(--color-text);
		color: var(--color-bg);
	}
</style>
