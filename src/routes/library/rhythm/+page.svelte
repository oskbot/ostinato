<script>
	import Shell from "#lib/Shell.svelte";
	import { resolve } from "$app/paths";
	import { RHYTHMS, tuneNotes } from "#lib/music/rhythm.js";
	import { ui } from "#lib/i18n/index.js";
</script>

<svelte:head>
	<title>{ui("nav_rhythm")} · ostinato</title>
	<meta property="og:title" content={ui("nav_rhythm")} />
	<meta name="description" content={ui("lib_rhythm_about")} />
</svelte:head>

<Shell shell="index" label={ui("nav_library")} title={ui("nav_rhythm")} line={ui("lib_rhythm_about")}>

<ul class="grid">
	{#each RHYTHMS as r}
		<li>
			<entry-card notes={tuneNotes(r.example).join(" ")} rest={r.example.rest.join(" ")} bpm={r.example.bpm} label={r.name}><a href={resolve(`/library/rhythm/${r.id}`)}
				><strong lang="en">{r.name}</strong><small lang="en">{r.line}</small></a
			></entry-card>
		</li>
	{/each}
</ul>

</Shell>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
		gap: var(--space-2);
		padding: 0;
		list-style: none;
	}
	.grid a {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		padding: var(--space-3);
		border-radius: var(--radius);
		background: var(--color-surface, white);
		box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08);
		color: inherit;
		text-decoration: none;
	}
	.grid strong {
		font-size: 1.3rem;
		line-height: 1.2;
	}
	.grid small {
		color: var(--color-text-info);
	}
</style>
