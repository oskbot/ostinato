<script>
	import { resolve } from "$app/paths";
	import { pagesIn, tidyTitle, continueStep, STAGES } from "#lib/content.js";
	import { subscribe } from "#lib/store/progress.js";
	import { ui, pageLang } from "#lib/i18n/index.js";
	const lang = pageLang();

	/** folders to list, e.g. ["ex/practice"]; all stages by default, the ones to come too */
	let { sections = null } = $props();
	const stages = $derived(sections ? STAGES.filter((s) => sections.includes(s.folder)) : STAGES);

	// progress lives on the device, so it shows once the page runs in the browser
	let progress = $state({ steps: {}, last: null });
	$effect(() => subscribe((s) => (progress = s)));
	const next = $derived(continueStep(progress));
</script>

<div class="stages">
{#each stages as stage, n}
	{@const list = stage.folder ? pagesIn(stage.folder) : []}
	{@const count = list.filter((p) => progress.steps[p.path]?.done).length}
	<section class="stage" data-soon={stage.folder ? undefined : ""} data-complete={list.length && count === list.length ? "" : undefined}>
	<h2><small>{n + 1}</small> {stage.title}
		{#if list.length}<span {lang} data-ui>{ui("steps_count", { n: count, of: list.length })}</span>{:else}<span {lang} data-ui>{ui("coming")}</span>{/if}
	</h2>
	<p>{stage.about}</p>
	{#if list.length}
	<ol class="path">
		{#each list as page}
			<li>
				<a
					href={resolve(`/${page.path}`)}
					data-done={progress.steps[page.path]?.done ? "" : undefined}
					data-next={next?.path === page.path ? ui("up_next") : undefined}>{tidyTitle(page.title)}</a
				>
			</li>
		{/each}
	</ol>
	{/if}
	</section>
{/each}
</div>

<style>
	/* the stages side by side where there's room, in path order */
	.stages {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 24rem), 1fr));
		column-gap: 3rem;
		align-items: start;
	}
	.stage {
		margin: 2rem 0;
	}
	.stage h2 {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		margin: 0;
		font-size: 1.25rem;
	}
	.stage h2 small {
		color: var(--color-accent);
		font-size: 0.85rem;
	}
	.stage h2 span {
		margin-left: auto;
		font-size: 0.8rem;
		font-weight: normal;
		color: var(--color-text-info);
	}
	.stage > p {
		margin: 0.2rem 0 0.4rem;
		color: var(--color-text-info);
	}
	.stage[data-complete] h2 span {
		color: var(--color-done);
	}
	.stage[data-soon] {
		opacity: 0.55;
		margin: 1rem 0;
	}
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
		color: var(--color-on-accent, white);
	}
	.path a[data-next] {
		font-weight: 600;
	}
	.path a[data-next]::before {
		background: var(--color-hint);
	}
	.path a[data-next]::after {
		content: attr(data-next);
		margin-left: auto;
		font-size: 0.75rem;
		font-weight: normal;
		color: var(--color-hint-deep);
	}
</style>
