<script>
	import { resolve } from "$app/paths";
	import { pagesIn } from "#lib/content.js";
	let { data } = $props();
	const Page = $derived(data.component);
	const tidy = (t = "") => t.replace(/^Practice —\s*/, "").replace(/^./, (c) => c.toUpperCase());
	// when every quest on the page is done, the way on lights up
	let ready = $state(false);
	$effect(() => {
		data.path;
		ready = false;
		const on = () => (ready = true);
		document.addEventListener("quests:complete", on);
		return () => document.removeEventListener("quests:complete", on);
	});

	// a step on the path gets a way on to the next one
	const steps = $derived.by(() => {
		const folder = data.path.split("/").slice(0, -1).join("/");
		if (!folder.startsWith("ex/")) return null;
		const list = pagesIn(folder);
		const i = list.findIndex((p) => p.path === data.path);
		if (i < 0) return null;
		return { prev: list[i - 1], next: list[i + 1], n: i + 1, of: list.length, folder: folder.split("/").at(-1) };
	});
</script>

<svelte:head>
	<title>{data.metadata.title ? `${data.metadata.title} · ostinato` : "ostinato"}</title>
</svelte:head>

{#if steps}
	<p class="step">{steps.folder} · step {steps.n} of {steps.of}</p>
{/if}
{#if data.metadata.title}
	<h1 class="title">{steps ? tidy(data.metadata.title) : data.metadata.title}</h1>
{/if}
<Page />

{#if steps}
	<nav class="steps">
		{#if steps.next}
			<a class="next" class:ready href={resolve(`/${steps.next.path}`)}><small>{ready ? "Nice. On to the next one" : "Next"}</small>{tidy(steps.next.title)}</a>
		{:else}
			<a class="next" href={resolve("/ex")}><small>Done with {steps.folder}</small>Back to all lessons</a>
		{/if}
		{#if steps.prev}
			<a href={resolve(`/${steps.prev.path}`)}>‹ {tidy(steps.prev.title)}</a>
		{/if}
	</nav>
{/if}

<style>
	.step {
		margin: 0;
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--color-text-info);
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
		color: white;
		text-decoration: none;
		font-weight: 600;
		font-size: 1.1rem;
	}
	.steps .next.ready {
		background: var(--color-done);
		box-shadow: 0 0 0 0.3rem rgb(46 155 95 / 0.25);
	}
	.steps .next small {
		font-weight: normal;
		font-size: 0.8rem;
		opacity: 0.85;
	}
</style>
