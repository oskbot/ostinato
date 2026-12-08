<script>
	// everything you kept, newest first: named when it has a name, on keys, ▶ to play, its page when it has one
	import { resolve } from "$app/paths";
	import { subscribe, list, remove } from "#lib/store/favourites.js";
	import { describe } from "#lib/favourite.js";
	import { icon } from "#lib/ui/icons.js";
	import { ui, pageLang } from "#lib/i18n/index.js";
	import { encode } from "#lib/music/clip.js";

	// open it in the sketchpad: a chord held for a bar, or (a scale, an interval) one note after another
	const sketchOf = (f) => {
		const notes = f.gap ? f.notes.map((midi, i) => ({ midi, step: i * 2, len: 2 })) : f.notes.map((midi) => ({ midi, step: 0, len: 16 }));
		return resolve("/tools/sketchpad") + "#" + encode({ notes });
	};

	// interface words in your language, inside a page whose text is English
	const lang = pageLang();
	let items = $state(null);
	$effect(() => subscribe((s) => (items = list(s).map(describe))));

</script>

{#if items && !items.length}
	<p {lang} data-ui>{ui("fav_empty")}</p>
{:else if items}
	<ul {lang} data-ui>
		{#each items as f (f.id)}
			<li>
				<entry-card notes={f.notes.join(" ")} gap={f.gap} label={f.title} sketch={sketchOf(f)}>
					{#if f.href}
						<a href={resolve(f.href) + (f.query || "")}
							><strong>{f.title}</strong><small>{f.sub}</small><key-map notes={f.notes.join(" ")} labels="marked" play="none"></key-map></a
						>
					{:else}
						<div><strong>{f.title}</strong><small>{f.sub}</small><key-map notes={f.notes.join(" ")} labels="marked" play="none"></key-map></div>
					{/if}
				</entry-card>
				<button type="button" name="remove" aria-label={ui("fav_remove", { name: f.title })} title={ui("fav_remove", { name: f.title })} onclick={() => remove(f.id)}
					>{@html icon("trash")}</button
				>
			</li>
		{/each}
	</ul>
{/if}

<style>
	ul {
		display: grid;
		gap: 0.8rem;
		padding: 0;
		list-style: none;
	}
	li {
		position: relative;
	}
	li :is(a, div) {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		padding: 0.8rem 3.4rem 0 1rem;
		color: inherit;
		text-decoration: none;
	}
	strong {
		font-size: 1.5rem;
	}
	small {
		color: var(--color-text-info);
	}
	li :global(key-map) {
		margin: 0.6rem -2.4rem 0 0;
	}
	button[name="remove"] {
		position: absolute;
		top: 0.3rem;
		right: 0.3rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2.75rem;
		height: 2.75rem;
		border: 0;
		border-radius: 99rem;
		background: none;
		color: var(--color-text-info);
		cursor: pointer;
	}
	button[name="remove"]:hover,
	button[name="remove"]:focus-visible {
		background: var(--color-bg-2);
		color: var(--color-text);
	}
</style>
