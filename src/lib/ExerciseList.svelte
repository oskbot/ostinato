<script>
	import { resolve } from "$app/paths";
	import { pagesIn, tidyTitle, continueStep, PATH_SECTIONS } from "#lib/content.js";
	import { subscribe } from "#lib/store/progress.js";

	/** folders to list, e.g. ["ex/practice"] */
	let { sections = PATH_SECTIONS } = $props();
	const names = { "ex/intro": "First, the keys", "ex/practice": "Play", "ex/theory": "Theory" };

	// progress lives on the device, so it shows once the page runs in the browser
	let progress = $state({ steps: {}, last: null });
	$effect(() => subscribe((s) => (progress = s)));
	const next = $derived(continueStep(progress));
</script>

{#each sections as section}
	<h2>{names[section] || section.split("/").at(-1)}</h2>
	<ol class="path">
		{#each pagesIn(section) as page}
			<li>
				<a
					href={resolve(`/${page.path}`)}
					data-done={progress.steps[page.path]?.done ? "" : undefined}
					data-next={next?.path === page.path ? "" : undefined}>{tidyTitle(page.title)}</a
				>
			</li>
		{/each}
	</ol>
{/each}

<style>
	.path {
		list-style: none;
		padding: 0;
		counter-reset: step;
	}
	.path li {
		counter-increment: step;
		margin: 0;
	}
	.path a {
		display: flex;
		gap: 0.9rem;
		align-items: center;
		min-height: 3rem;
		padding: 0.6rem 0.2rem;
		border-bottom: 1px solid var(--color-bg-2);
		color: inherit;
		text-decoration: none;
	}
	.path a::before {
		content: counter(step);
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: var(--color-bg-2);
		font-size: 0.85rem;
		font-weight: 600;
	}
	.path a[data-done] {
		color: var(--color-text-info);
	}
	.path a[data-done]::before {
		content: "✓";
		background: var(--color-done);
		color: white;
	}
	.path a[data-next] {
		font-weight: 600;
	}
	.path a[data-next]::before {
		background: var(--color-hint);
	}
	.path a[data-next]::after {
		content: "up next";
		margin-left: auto;
		font-size: 0.75rem;
		font-weight: normal;
		color: var(--color-hint-deep);
	}
</style>
