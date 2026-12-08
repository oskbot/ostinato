<script>
	/* the way through: one road of lessons, unit by unit. Done ones are ticked,
	   the next one is big and says Start, the rest wait their turn. Only the
	   first unit still to come shows, so the road reveals itself as you go. */
	import { resolve } from "$app/paths";
	import { pagesIn, tidyTitle, continueStep, pathSteps, STAGES } from "#lib/content.js";
	import { subscribe } from "#lib/store/progress.js";
	import { ui, pageLang } from "#lib/i18n/index.js";
	const lang = pageLang();

	let progress = $state({ steps: {}, last: null });
	$effect(() => subscribe((s) => (progress = s)));
	const isDone = (p) => !!progress.steps[p.path]?.done;
	const next = $derived(continueStep(progress) || pathSteps().find((p) => !isDone(p)));
	const order = $derived(pathSteps().map((p) => p.path));
	const locked = (p) => !isDone(p) && next && order.indexOf(p.path) > order.indexOf(next.path);
	// units you've reached, plus a glimpse of the one after
	const units = $derived.by(() => {
		const withLessons = STAGES.filter((s) => s.folder);
		const reached = withLessons.filter((s) => pagesIn(s.folder).some((p) => isDone(p) || p.path === next?.path));
		const shown = withLessons.slice(0, Math.max(1, withLessons.indexOf(reached.at(-1)) + 2));
		return shown.length === withLessons.length ? [...shown, STAGES.find((s) => !s.folder)] : shown;
	});
	// the road swings left and right
	const swing = (i) => Math.round(Math.sin(i * 1.1) * 28);
	$effect(() => {
		if (next) requestAnimationFrame(() => document.querySelector("[data-road-now]")?.scrollIntoView({ block: "center" }));
	});
</script>

{#each units as stage, u}
	{@const list = stage.folder ? pagesIn(stage.folder) : []}
	{@const count = list.filter(isDone).length}
	<section data-unit data-state={!list.length || list.every(locked) ? "ahead" : count === list.length ? "done" : "now"}>
		<header>
			<small>{u + 1}</small>
			<strong>{stage.title}</strong>
			{#if list.length && !list.every(locked)}<span>{count}/{list.length}</span>{/if}
		</header>
		{#if list.length && !list.every(locked)}
			<ol>
				{#each list as p, i}
					{@const now = p.path === next?.path}
					<li style:--swing="{swing(i)}%">
						{#if locked(p)}
							<span data-node="locked" aria-label={ui("still_to_come", { title: tidyTitle(p.title) })} {lang} data-ui><b aria-hidden="true">{i + 1}</b></span>
						{:else}
							<a
								href={resolve(`/${p.path}`)}
								data-node={now ? "now" : isDone(p) ? "done" : "open"}
								data-road-now={now ? "" : undefined}
								aria-label={isDone(p) ? ui("step_done", { title: tidyTitle(p.title) }) : now ? ui("step_up_next", { title: tidyTitle(p.title) }) : tidyTitle(p.title)}
								{lang} data-ui
							>
								{#if now}<em aria-hidden="true">{ui("start")}</em>{/if}
								<b aria-hidden="true">{isDone(p) ? "✓" : i + 1}</b>
							</a>
						{/if}
						<small aria-hidden="true">{tidyTitle(p.title)}</small>
					</li>
				{/each}
			</ol>
		{:else}
			<p>{stage.about}</p>
		{/if}
	</section>
{/each}

<style>
	[data-unit] {
		margin: 1.5rem 0 2.5rem;
	}
	header {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		padding: 0.9rem 1.1rem;
		border-radius: var(--radius);
		background: var(--color-accent);
		color: var(--color-on-accent, white);
	}
	header small { opacity: 0.7; }
	header strong { font-size: 1.15rem; }
	header span { margin-left: auto; font-size: 0.85rem; opacity: 0.8; }
	[data-state="done"] header { background: var(--color-done); }
	[data-state="ahead"] header { background: var(--color-bg-2); color: var(--color-text-info); }
	[data-state="ahead"] p { margin: 0.5rem 1.1rem; color: var(--color-text-info); }
	ol {
		list-style: none;
		margin: 1.5rem 0 0;
		padding: 0;
		display: grid;
		gap: 1.1rem;
	}
	li {
		display: flex;
		flex-direction: column;
		align-items: center;
		translate: var(--swing) 0;
	}
	li small {
		max-width: 12rem;
		margin-top: 0.3rem;
		text-align: center;
		font-size: 0.8rem;
		color: var(--color-text-info);
	}
	[data-node] {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.2rem;
		height: 4.2rem;
		border-radius: 50%;
		background: var(--color-bg-2);
		color: var(--color-text-info);
		font-size: 1.2rem;
		text-decoration: none;
		box-shadow: inset 0 -0.3rem 0 rgb(0 0 0 / 0.12);
	}
	[data-node="done"] {
		background: var(--color-done);
		color: var(--color-on-accent, white);
	}
	[data-node="open"] {
		background: var(--color-surface);
		color: var(--color-text);
	}
	[data-node="now"] {
		width: 5.2rem;
		height: 5.2rem;
		margin-top: 2.2rem;
		background: var(--color-accent);
		color: var(--color-on-accent, white);
		font-size: 1.5rem;
		box-shadow: inset 0 -0.35rem 0 rgb(0 0 0 / 0.25), 0 0 0 0.45rem var(--color-hint);
	}
	[data-node="now"] em {
		position: absolute;
		bottom: calc(100% + 0.7rem);
		padding: 0.3rem 0.8rem;
		border-radius: var(--radius);
		background: var(--color-surface);
		color: var(--color-text);
		font-style: normal;
		font-weight: 700;
		font-size: 0.95rem;
		box-shadow: 0 0.2rem 0.6rem rgb(0 0 0 / 0.15);
		animation: bob 1.6s ease-in-out infinite;
	}
	[data-node="now"] + small { color: var(--color-text); font-weight: 600; }
	[data-node="locked"] { opacity: 0.55; }
	@keyframes bob { 50% { translate: 0 -0.25rem; } }
	@media (prefers-reduced-motion: reduce) { [data-node="now"] em { animation: none; } }
</style>
