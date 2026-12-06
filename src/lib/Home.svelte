<script>
	import { resolve } from "$app/paths";
	import { goto } from "$app/navigation";
	import { STAGES, pagesIn, pathSteps, continueStep, tidyTitle } from "#lib/content.js";
	import { subscribe, markAll } from "#lib/store/progress.js";
	import ExerciseList from "#lib/ExerciseList.svelte";

	// a first visit: one way in, and two quiet doors for those who already play
	let progress = $state(null);
	$effect(() => subscribe((s) => (progress = s)));
	const next = $derived(progress && continueStep(progress));
	const begun = $derived(progress && Object.keys(progress.steps).length > 0);
	const levels = STAGES.filter((s) => s.folder);

	// jumping to a level counts the levels before it as done
	function jump(stage) {
		const first = pagesIn(stage.folder)[0];
		const steps = pathSteps();
		const before = steps.slice(0, steps.findIndex((p) => p.path === first.path)).map((p) => p.path);
		markAll(before, first.path);
		goto(resolve(`/${first.path}`));
	}
	const openAll = async () => (await import("#lib/store/open.js")).setOpen(true);
</script>

<!-- a first visit is one button; the rest shows up as you go -->
{#if next}
	<a class="start" href={resolve(`/${next.path}`)}><small>Pick up where you left off</small>{tidyTitle(next.title)}</a>
{:else}
	<a class="start first" href={resolve("/ex/intro/001-make-a-sound")}>Start learning</a>
{/if}

{#if begun}
	<ExerciseList />
{:else}
	<details class="door">
		<summary>I already play</summary>
		<ol>
			{#each levels as stage, n}
				<li>
					<button type="button" onclick={() => jump(stage)}><small>{n + 1}</small> {stage.title}<span>{stage.about}</span></button>
				</li>
			{/each}
		</ol>
		<a href={resolve("/progress")}>I have a save code</a>
		<button type="button" data-guided onclick={openAll}>Open everything</button>
	</details>
{/if}

<style>
	.start small {
		display: block;
		font-size: 0.8rem;
		font-weight: normal;
		opacity: 0.8;
	}
	/* first visit: the one thing to do, big, in the middle */
	.start.first {
		max-width: 24rem;
		margin-inline: auto;
		padding: 1.4rem 1rem;
		font-size: 1.5rem;
	}
	details.door {
		margin-top: 1.5rem;
		text-align: center;
		color: var(--color-text-info);
	}
	details.door[open] {
		text-align: left;
	}
	details.door > a,
	details.door > button {
		display: inline-block;
		margin: 0.8rem 1rem 0 0;
		padding: 0.4rem 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-decoration: underline;
	}
	.door {
		display: block;
		width: 100%;
		margin: 0.4rem 0;
		padding: 0.8rem 1rem;
		border: 0;
		border-radius: var(--radius);
		color: inherit;
		font: inherit;
		text-align: left;
		text-decoration: none;
	}
	.door span,
	.door ol span {
		display: block;
		font-size: 0.85rem;
		color: var(--color-text-info);
	}
	:global(html[data-open]) [data-guided] {
		display: none;
	}
	details.door summary {
		min-height: 1.5rem;
		cursor: pointer;
	}
	details.door ol {
		margin: 0.6rem 0 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 0.3rem;
	}
	details.door ol button {
		width: 100%;
		min-height: 2.75rem;
		padding: 0.6rem 0.8rem;
		border: 0;
		border-radius: var(--radius);
		background: var(--color-surface);
		color: inherit;
		font: inherit;
		font-weight: 600;
		text-align: left;
	}
	details.door ol small {
		color: var(--color-text-info);
		margin-right: 0.3rem;
	}
	details.door ol span {
		font-weight: normal;
	}
</style>
