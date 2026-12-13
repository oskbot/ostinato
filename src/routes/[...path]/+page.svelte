<script>
	import { resolve } from "$app/paths";
	import { pagesIn, tidyTitle, stageOf, PATH_SECTIONS } from "#lib/content.js";
	import Shell from "#lib/Shell.svelte";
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
		hasTask = !!document.querySelector("#content quest-list, #content jam-band, #content beat-tap, #content ear-quiz");
		visit(path);
		const unsub = subscribe((s) => (done = !!s.steps[path]?.done));
		const finish = () => {
			justDone = true;
			markDone(path);
			// done: the way on (and "Saved" above it) in sight above the keys, now and once a kept version is stored
			setTimeout(showNext, 200);
		};
		const onKept = () => justDone && setTimeout(showNext, 50);
		document.addEventListener("tune:kept", onKept);
		const onQuiz = (e) => e.detail?.passed && finish();
		// a page with two bands (two halves of a song) is done when every one of them has had its round
		const passed = new Set();
		const onJam = (e) => {
			if (!e.detail?.passed) return;
			passed.add(e.target);
			if ([...document.querySelectorAll("#content jam-band, #content beat-tap")].every((b) => passed.has(b))) finish();
		};
		document.addEventListener("quests:complete", finish);
		document.addEventListener("jam:end", onJam);
		document.addEventListener("quiz:end", onQuiz);
		return () => {
			unsub();
			document.removeEventListener("tune:kept", onKept);
			document.removeEventListener("quests:complete", finish);
			document.removeEventListener("jam:end", onJam);
			document.removeEventListener("quiz:end", onQuiz);
		};
	});
	// which shell: a step of the path is an entry; lists are an index; docs and about are prose; tools are workspaces
	const INDEX = ["ex", "docs", "docs/components", "favourites", "progress"];
	const shell = $derived(
		data.metadata.shell || (steps ? "entry" : data.path === "" ? null : INDEX.includes(data.path) ? "index" : /^tools\/./.test(data.path) ? "workspace" : "prose"),
	);
	const LABELS = { docs: "nav_docs", info: "nav_about", ex: "nav_lessons" };
	const label = $derived(LABELS[data.path.split("/")[0]] ? ui(LABELS[data.path.split("/")[0]]) : "");
	// the other steps of this stage, for the rail
	let progress = $state({});
	$effect(() => subscribe((s) => (progress = s.steps || {})));
	const stageSteps = $derived(steps ? pagesIn(data.path.split("/").slice(0, -1).join("/")) : []);
	/* the Next card above the open keys: scrolled up just enough, never down */
	const showNext = () => {
		const next = document.querySelector('[data-slot="next"] a[rel="next"]');
		if (!next) return;
		const dock = document.querySelector("piano-app:not([folded])");
		const limit = dock ? dock.getBoundingClientRect().top : innerHeight;
		const over = next.getBoundingClientRect().bottom + 8 - limit;
		if (over <= 0) return;
		// whatever scrolls it: the shell's content box on a phone, else the page
		let box = next.parentElement;
		while (box && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight)) box = box.parentElement;
		(box || window).scrollBy({ top: over, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
	};
	const onNext = () => {
		const hasTask = document.querySelector("#content quest-list, #content jam-band, #content beat-tap, #content ear-quiz");
		if (!hasTask) markDone(data.path);
	};
</script>

<svelte:head>
	<title>{data.metadata.title ? `${data.metadata.title} · ostinato` : "ostinato"}</title>
	{#if data.metadata.title}<meta property="og:title" content={tidyTitle(data.metadata.title)} />{/if}
	{#if data.metadata.description}<meta name="description" content={data.metadata.description} />{/if}
</svelte:head>

{#snippet stepLabel()}
	<span {lang} data-ui>{ui("step_n_of", { n: steps.n, of: steps.of })}</span>
	{#if done}<span data-done {lang} data-ui>{ui("done")}</span>{/if}
{/snippet}

{#snippet stageRail()}
	<h2 lang="en">{steps.folder}</h2>
	<ol>
		{#each stageSteps as p, i}
			<li>
				<a href={resolve(`/${p.path}`)} aria-current={p.path === data.path ? "page" : undefined}
					><span data-mark aria-hidden="true">{progress[p.path]?.done ? "✓" : i + 1}</span><span lang="en">{tidyTitle(p.title)}</span>{#if progress[p.path]?.done}<span data-sr {lang} data-ui> {ui("done")}</span>{/if}</a
				>
			</li>
		{/each}
	</ol>
{/snippet}

{#snippet tocRail()}
	<h2 {lang} data-ui>{ui("on_this_page")}</h2>
	<ol>
		{#each data.toc as h}<li data-depth={h.depth}><a href="#{h.id}">{h.label}</a></li>{/each}
	</ol>
{/snippet}

{#snippet lessonNext()}
	{#if steps.next}
		<a rel="next" class="next" {lang} data-ui="box" data-next={ui("next_stage", { stage: "" })} class:ready={justDone} class:quiet={hasTask && !justDone && !done} onclick={onNext} shortcut="lesson-next" href={resolve(`/${steps.next.path}`)}
			><small>{#if steps.newStage}{justDone ? ui("nice") + " " : ""}{ui("next_stage", { stage: "" })}<span lang="en">{stageOf(steps.next.path)?.title}</span>{:else}{justDone ? ui("nice_next") : ui("next")}{/if}</small><span lang="en">{tidyTitle(steps.next.title)}</span></a
		>
	{:else}
		<a rel="next" class="next" {lang} data-ui="box" data-next={ui("next_stage", { stage: "" })} class:ready={justDone} class:quiet={hasTask && !justDone && !done} onclick={onNext} shortcut="lesson-next" href={resolve("/ex")}
			><small>{#if justDone}{ui("last_here")}{:else}{ui("end_of", { stage: "" })}<span lang="en">{steps.folder}</span>{/if}</small>{ui("back_to_lessons")}</a
		>
	{/if}
	{#if steps.prev}
		<a rel="prev" href={resolve(`/${steps.prev.path}`)} aria-label={ui("back_to", { title: tidyTitle(steps.prev.title) })}>‹</a>
	{/if}
{/snippet}

{#snippet related()}
	{#if chordsInLesson(data.path).length}
		<nav class="chords" aria-label={ui("chords_in_lesson")} {lang} data-ui>
			<small>{ui("in_library")}</small>
			{#each chordsInLesson(data.path) as c}<a href={resolve(`/library/chords/${c.slug}`)}>{c.label}</a>{/each}
		</nav>
	{/if}
{/snippet}

{#if !shell}
	{#if data.metadata.title && data.metadata.heading !== false}<h1 class="title">{data.metadata.title}</h1>{/if}
	<Page />
{:else if steps}
	<Shell shell={shell} label={stepLabel} title={tidyTitle(data.metadata.title)} line={data.metadata.line === false ? "" : data.metadata.line || data.metadata.description} next={lessonNext} nextLabel={ui("lesson_steps")} rail={stageRail} railLabel={ui("lesson_steps")}>
		<Page />
		{@render related()}
	</Shell>
{:else}
	<Shell {shell} {label} title={data.metadata.heading === false ? "" : data.metadata.title} line={data.metadata.line || data.metadata.description} rail={shell === "prose" && data.toc.length > 1 ? tocRail : undefined} railLabel={ui("on_this_page")}>
		<Page />
		{@render related()}
	</Shell>
{/if}

<style>
	.chords {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
		margin-top: var(--space-5);
	}
	.chords small {
		width: 100%;
		color: var(--color-text-info);
	}
	.chords a {
		min-width: 3rem;
		padding: var(--space-2) var(--space-3);
		text-align: center;
		border-radius: var(--radius);
		background: var(--color-surface, white);
		box-shadow: 0 0.1rem 0.3rem rgb(0 0 0 / 0.08);
		color: inherit;
		text-decoration: none;
		font-weight: 600;
	}
	[data-done] {
		margin-left: var(--space-2);
		color: var(--color-done);
	}
	/* the Next row's look is shells.css; here its states: ready (done), quiet (a task first) */
	.next {
		color: var(--color-text-info);
		font-size: 1rem;
		transition: background-color 300ms ease-out, box-shadow 300ms ease-out, transform 120ms var(--ease-out);
	}
	.next:not(.quiet) {
		border-color: transparent;
		background: var(--color-accent);
		color: var(--color-on-accent, white);
		font-weight: 600;
	}
	.next.ready {
		background: var(--color-done);
		box-shadow: 0 0 0 0.3rem color-mix(in srgb, var(--color-done) 25%, transparent);
		animation: nudge 600ms var(--ease-spring) 2;
	}
	.next:active {
		transform: scale(0.97);
	}
	.next small {
		font-weight: normal;
		font-size: 0.85rem;
		opacity: 0.85;
	}
	.next small::after { content: " "; }
	.next.quiet small { display: none; }
	.next.quiet {
		display: flex;
		align-items: center;
	}
	.next.quiet::before { content: attr(data-next); }
	.next.quiet::after { content: " ›"; }
	.next.quiet::before,
	.next.quiet::after {
		flex: none;
		white-space: pre;
	}
	.next.quiet > span {
		min-width: 0;
	}
	[data-sr] {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	[data-mark] {
		display: inline-grid;
		place-items: center;
		flex: none;
		width: 1.5rem;
		font-size: 0.8rem;
	}
	li[data-depth="3"] a {
		padding-left: 1.6rem; /* geometry: past the 1.5rem marker */
		font-size: 0.9rem;
	}
</style>
