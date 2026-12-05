<script>
	import { resolve } from "$app/paths";
	import { pagesIn } from "#lib/content.js";

	/** folders to list, e.g. ["ex/practice"] */
	let { sections = ["ex/intro", "ex/practice", "ex/theory"] } = $props();
	const names = { "ex/intro": "First, the keys", "ex/practice": "Play", "ex/theory": "Theory" };
	// "Practice — the four chord loop" reads better as "The four chord loop"
	const short = (t) => t.replace(/^[^—]+—\s*/, "").replace(/^./, (c) => c.toUpperCase());
</script>

{#each sections as section}
	<h2>{names[section] || section.split("/").at(-1)}</h2>
	<ol class="path">
		{#each pagesIn(section) as page}
			<li><a href={resolve(`/${page.path}`)}>{short(page.title)}</a></li>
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
		padding: 0.75rem 0.2rem;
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
</style>
