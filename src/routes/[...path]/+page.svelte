<script>
	import { resolve } from "$app/paths";
	import { pagesIn, tidyTitle, stageOf, PATH_SECTIONS } from "#lib/content.js";
	import { chordsInLesson } from "#lib/music/library.js";
	import { markDone, visit, subscribe } from "#lib/store/progress.js";
	import { ui, pageLang } from "#lib/i18n/index.js";
	// the page (layout) is English for its lesson text; the parts here are the interface, in yours
	const lang = pageLang();
	let { data } = $props();
	const Page = $derived(data.component);

	// a step on the path gets a way on to the next one
	const steps = $derived.by(() => {
		const folder = data.path.split("/").slice(0, -1).join("/");
		if (!folder.startsWith("ex/")) return null;
		const list = pagesIn(folder);
		const i = list.findIndex((p) => p.path === data.path);
		if (i < 0) return null;
		// at the end of a stage, the next one starts
		const after = !list[i + 1] && pagesIn(PATH_SECTIONS[PATH_SECTIONS.indexOf(folder) + 1] || "")[0];
		return { prev: list[i - 1], next: list[i + 1] || after, newStage: !!after, n: i + 1, of: list.length, folder: stageOf(data.path)?.title || folder.split("/").at(-1) };
	});

	// progress: remember where you are; a step is done when its quests are,
	// when you got through a round with the band, or (a page to read) when you move on
	let done = $state(false);
	let justDone = $state(false);
	// a page with something to do keeps Next quiet until it's done
	let hasTask = $state(false);
	$effect(() => {
		const path = data.path;
		if (!steps) return;
		justDone = false;
		hasTask = !!document.querySelector("#content quest-list, #content jam-band, #content ear-quiz");
		visit(path);
		const unsub = subscribe((s) => (done = !!s.steps[path]?.done));
		const finish = () => {
			justDone = true;
			markDone(path);
		};
		const onJam = (e) => e.detail?.passed && finish();
		document.addEventListener("quests:complete", finish);
		document.addEventListener("jam:end", onJam);
		document.addEventListener("quiz:end", onJam);
		return () => {
			unsub();
			document.removeEventListener("quests:complete", finish);
			document.removeEventListener("jam:end", onJam);
			document.removeEventListener("quiz:end", onJam);
		};
	});
	// the exercise and Next hold together at the bottom (phone) or the side (wide):
	// each needs to know how tall the other is
	$effect(() => {
		data.path;
		const page = document.querySelector("#content > .page");
		const q = page?.querySelector(":scope > quest-list:only-of-type");
		const n = page?.querySelector(":scope > nav.steps");
		if (!q || !n) return;
		const ro = new ResizeObserver(() => {
			page.style.setProperty("--quest-h", q.offsetHeight + "px");
			page.style.setProperty("--next-h", n.offsetHeight + "px");
		});
		ro.observe(q);
		ro.observe(n);
		return () => ro.disconnect();
	});
	const onNext = () => {
		const hasTask = document.querySelector("#content quest-list, #content jam-band, #content ear-quiz");
		if (!hasTask) markDone(data.path);
	};
</script>

<svelte:head>
	<title>{data.metadata.title ? `${data.metadata.title} · ostinato` : "ostinato"}</title>
	{#if data.metadata.title}<meta property="og:title" content={tidyTitle(data.metadata.title)} />{/if}
	{#if data.metadata.description}<meta name="description" content={data.metadata.description} />{/if}
</svelte:head>

{#if steps}
	<p class="step" {lang} data-ui>
		{ui("step_n_of", { n: steps.n, of: steps.of })}
		{#if done}<span class="done">{ui("done")}</span>{/if}
	</p>
{/if}
{#if data.metadata.title && data.metadata.heading !== false}
	<h1 class="title">{steps ? tidyTitle(data.metadata.title) : data.metadata.title}</h1>
{/if}
<Page />

{#if chordsInLesson(data.path).length}
	<nav class="chords" aria-label={ui("chords_in_lesson")} {lang} data-ui>
		<small>{ui("in_library")}</small>
		{#each chordsInLesson(data.path) as c}<a href={resolve(`/library/chords/${c.slug}`)}>{c.label}</a>{/each}
	</nav>
{/if}

{#if steps}
	<nav class="steps" aria-label={ui("lesson_steps")} {lang} data-ui>
		{#if steps.next}
			<a class="next" data-ui="box" data-next={ui("next_stage", { stage: "" })} class:ready={justDone} class:quiet={hasTask && !justDone && !done} onclick={onNext} accesskey="n" href={resolve(`/${steps.next.path}`)}
				><small>{#if steps.newStage}{justDone ? ui("nice") + " " : ""}{ui("next_stage", { stage: "" })}<span lang="en">{stageOf(steps.next.path)?.title}</span>{:else}{justDone ? ui("nice_next") : ui("next")}{/if}</small><span lang="en">{tidyTitle(steps.next.title)}</span></a
			>
		{:else}
			<a class="next" data-ui="box" data-next={ui("next_stage", { stage: "" })} class:ready={justDone} class:quiet={hasTask && !justDone && !done} onclick={onNext} accesskey="n" href={resolve("/ex")}
				><small>{#if justDone}{ui("last_here")}{:else}{ui("end_of", { stage: "" })}<span lang="en">{steps.folder}</span>{/if}</small>{ui("back_to_lessons")}</a
			>
		{/if}
		{#if steps.prev}
			<a class="prev" data-ui="box" href={resolve(`/${steps.prev.path}`)} aria-label={ui("back_to", { title: tidyTitle(steps.prev.title) })}>‹ <span lang="en">{tidyTitle(steps.prev.title)}</span></a>
		{/if}
	</nav>
{/if}

<style>
	.chords {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		margin-top: 2rem;
	}
	.chords small {
		width: 100%;
		color: var(--color-text-info);
	}
	.chords a {
		min-width: 3rem;
		padding: 0.5rem 0.8rem;
		text-align: center;
		border-radius: var(--radius);
		background: var(--color-surface, white);
		box-shadow: 0 0.1rem 0.3rem rgb(0 0 0 / 0.08);
		color: inherit;
		text-decoration: none;
		font-weight: 600;
	}
	.step {
		margin: 0;
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--color-text-info);
	}
	.step .done {
		margin-left: 0.5rem;
		color: var(--color-done);
	}
	.steps {
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
		margin-top: 2.5rem;
	}
	.steps a {
		color: var(--color-text-info);
	}
	.steps .next {
		display: flex;
		flex-direction: column;
		padding: 0.9rem 1.1rem;
		border-radius: var(--radius);
		background: var(--color-accent);
		color: var(--color-on-accent, white);
		text-decoration: none;
		font-weight: 600;
		font-size: 1.1rem;
	}
	.steps .next.ready {
		background: var(--color-done);
		box-shadow: 0 0 0 0.3rem color-mix(in srgb, var(--color-done) 25%, transparent);
		animation: nudge 600ms var(--ease-spring) 2;
	}
	.steps .next {
		transition: background-color 300ms ease-out, box-shadow 300ms ease-out, transform 120ms var(--ease-out);
	}
	.steps .next:active {
		transform: scale(0.97);
	}
	/* not yet: the exercise is what matters, Next waits at the side */
	.steps .next.quiet {
		align-self: flex-start;
		padding: 0.6rem 0;
		background: none;
		color: var(--color-text-info);
		font-size: 1rem;
		font-weight: normal;
	}
	.steps .next.quiet small { display: none; }
	.steps .next.quiet::after { content: " ›"; }
	.steps .next.quiet { flex-direction: row; gap: 0.3rem; }
	.steps .next.quiet::before { content: attr(data-next); }
	.steps .next small {
		font-weight: normal;
		font-size: 0.8rem;
		opacity: 0.85;
	}
</style>
