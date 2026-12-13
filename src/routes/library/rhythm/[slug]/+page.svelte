<script>
	import { resolve } from "$app/paths";
	import { goto } from "$app/navigation";
	import { RHYTHMS, rhythmById, tuneNotes } from "#lib/music/rhythm.js";
	import { ROOTS } from "#lib/music/scales.js";
	import { mine, keep } from "#lib/store/mine.js";
	import { queryOf } from "#lib/music/projects.js";
	import KeyPicker from "#lib/KeyPicker.svelte";
	import { ui } from "#lib/i18n/index.js";
	import Shell from "#lib/Shell.svelte";
	let { data } = $props();
	let root = $state("C");
	const r = $derived(rhythmById(data.slug));
	const i = $derived(RHYTHMS.indexOf(r));
	const notes = $derived(tuneNotes(r.example, Math.max(0, ROOTS.indexOf(root))));
	// your own version (from the lesson, or made here): the studio opens that project, never the page's tune
	let id = $state(null);
	$effect(() => {
		id = mine(r.id);
	});
	// the simple editor first: your tune, one drum row; More is the whole pad
	const studio = (pid) => `${resolve("/tools/sketchpad")}?${queryOf(`take:${pid}`)}&simple`;
	let saving = $state(false);
	let failed = $state(false);
	let tap = $state();
	/* no version of yours yet: this one, as it is on the page now, becomes it; the studio opens once it is stored */
	const makeMine = async () => {
		saving = true;
		failed = false;
		try {
			const rests = tap?.rests ?? r.example.rest.map((b) => b - 1);
			const pid = await keep(r.id, { title: ui(`tune_mine_${r.id}`), bpm: r.example.bpm, beats: notes.length, notes: notes.flatMap((midi, k) => (rests.includes(k) ? [] : [{ midi, step: k * 4, len: 3 }])) });
			goto(studio(pid));
		} catch {
			failed = true;
		}
		saving = false;
	};
</script>

<svelte:head>
	<title>{r.name} · ostinato</title>
	<meta property="og:title" content={r.name} />
	<meta name="description" content="{r.line} {r.about}" />
</svelte:head>

<Shell shell="entry" label={ui("one_rhythm")} title={r.name} titleLang="en" line={r.line} lineLang="en" nextLabel={ui("other_rhythms")} railLabel={ui("nav_rhythm")}>
	<KeyPicker bind:root />
	{#key notes.join(" ")}
		<beat-tap bind:this={tap} notes={notes.join(" ")} rest={r.example.rest.join(" ")} bpm={r.example.bpm} move></beat-tap>
	{/key}

	<div class="studio">
		{#if id}
			<a class="go" href={studio(id)}>{ui("rhythm_open_mine")}</a>
		{:else}
			<button type="button" class="go" disabled={saving} onclick={makeMine}>{ui("rhythm_make_mine")}</button>
		{/if}
		{#if failed}<p role="status">{ui("tune_not_saved")} <button type="button" onclick={makeMine}>{ui("tune_try_again")}</button></p>{/if}
	</div>

	<p lang="en">{r.about}</p>

	<ul class="chips">
		<li><span>{ui("rhythm_learned")}</span> <a href={resolve(`/${r.lesson.path}`)} lang="en">{r.lesson.name}</a></li>
		{#each r.madeOf as x}<li><span>{ui("rhythm_made_of")}</span> <a href={resolve(`/${x.path}`)} lang="en">{x.name}</a></li>{/each}
		{#each r.partOf as x}<li><span>{ui("rhythm_part_of")}</span> <a href={resolve(`/${x.path}`)} lang="en">{x.name}</a></li>{/each}
	</ul>

	{#snippet next()}
		{#if RHYTHMS[i + 1]}<a rel="next" href={resolve(`/library/rhythm/${RHYTHMS[i + 1].id}`)}><span lang="en">{RHYTHMS[i + 1].name} ›</span></a>{:else}<a rel="next" href={resolve("/library/rhythm")}>{ui("other_rhythms")} ›</a>{/if}
	{/snippet}
</Shell>

<style>
	.studio {
		margin: var(--space-4) 0;
	}
	.go {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 3rem;
		border-radius: var(--radius);
		font-weight: 600;
		text-decoration: none;
	}
	.chips {
		display: grid;
		gap: var(--space-2);
		padding: 0;
		list-style: none;
	}
	.chips li {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-height: 2.75rem;
	}
	.chips span {
		color: var(--color-text-info);
		min-width: 6rem;
	}
	.chips a {
		font-weight: 600;
	}
</style>
