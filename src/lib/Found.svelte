<script>
	// what you found, by day, newest first: each a link to its page
	import { resolve } from "$app/paths";
	import { subscribe, history } from "#lib/store/collection.js";
	import { chordBySlug } from "#lib/music/library.js";
	import { intervalById } from "#lib/music/intervals.js";
	import { scaleById } from "#lib/music/scales.js";
	import { ui, pageLang, named } from "#lib/i18n/index.js";

	// interface words in your language, inside a page whose text is English
	const lang = pageLang();
	let days = $state(null);
	$effect(() => subscribe((s) => (days = history(s))));
	const NAME = {
		chord: (id) => chordBySlug(id) && named(chordBySlug(id).symbol),
		interval: (id) => intervalById(id)?.name,
		scale: (id) => scaleById(id)?.name,
	};
	const nameOf = (x) => NAME[x.kind]?.(x.id);
	const dayName = (day) => new Date(`${day}T12:00:00`).toLocaleDateString(pageLang(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });
</script>

<h2 {lang} data-ui>{ui("found_title")}</h2>
{#if days && !days.length}
	<p {lang} data-ui>{ui("found_empty")}</p>
{:else if days}
	{#each days as d (d.day)}
		<h3 {lang} data-ui><time datetime={d.day}>{dayName(d.day)}</time></h3>
		<ul {lang} data-ui>
			{#each d.items.filter(nameOf) as x (x.kind + x.id)}
				<li><a href={resolve(`/library/${x.kind}s/${x.id}`)}>{nameOf(x)}</a> <small>{ui(`kind_${x.kind}`)}</small></li>
			{/each}
		</ul>
	{/each}
{/if}

<style>
	h3 {
		margin: 1.4rem 0 0.3rem;
		font-size: 1rem;
		color: var(--color-text-info);
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
	}
	a {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		font-weight: 600;
	}
	small {
		color: var(--color-text-info);
	}
</style>
