<script>
	import { resolve } from "$app/paths";
	import { subscribe as progressOf } from "#lib/store/progress.js";
	import { subscribe as recordingOf, phrase } from "#lib/store/recordings.js";
	import { continueStep, tidyTitle } from "#lib/content.js";
	import { quantise } from "#lib/music/clip.js";
	import { appendToSketch } from "#lib/favourite.js";
	import Shell from "#lib/Shell.svelte";
	import { ui, pageLang } from "#lib/i18n/index.js";

	/*
	  Home is a scratch pad: the piano open, what you play rising above the
	  keys (this session's recording), one quiet line into learning, and
	  + Sketch to keep the last phrase.
	*/
	const lang = pageLang();
	let progress = $state(null);
	$effect(() => progressOf((s) => (progress = s)));
	const next = $derived(progress && continueStep(progress));

	let fall = $state();
	let played = $state(false);
	$effect(() => {
		if (!fall) return;
		return recordingOf((rec) => {
			if (!rec) return;
			fall.origin = rec.origin;
			fall.notes = rec.tracks[0].notes;
			if (fall.notes.at(-1)?.off == null) { kept = false; said = ""; }
			played = true;
		});
	});

	// + Sketch: the last phrase, on the sketch's grid (90 bpm sixteenths), after what's in the sketch
	let said = $state("");
	let kept = $state(false);
	function keep() {
		const notes = phrase();
		if (!notes.length) return void (said = ui("scratch_nothing"));
		const t0 = notes[0].on;
		const grid = quantise(
			notes.map((n) => ({ ...n, on: n.on - t0, off: n.off - t0 })),
			{ bpm: 90, steps: 16, beats: 4 },
		);
		// a long phrase: its last 8 bars
		const last = Math.max(...grid.map((n) => n.step));
		const cut = Math.max(0, Math.floor(last / 16) - 7) * 16;
		const moved = grid.filter((n) => n.step >= cut).map((n) => ({ ...n, step: n.step - cut }));
		let text = null;
		try {
			text = appendToSketch(localStorage.getItem("ostinato:sketch"), moved);
			if (text) localStorage.setItem("ostinato:sketch", text);
		} catch { text = null; }
		kept = !!text;
		said = text ? ui("scratch_kept", { n: moved.length }) : ui("sketch_full", { max: 8 });
	}
</script>
<Shell shell="workspace" title="ostinato">
	<div data-slot="tool" data-plays="always" class="scratch">
		<div class="line" {lang}>
			<nav aria-label={ui("nav_lessons")} data-ui>
				{#if next}
					<a href={resolve(`/${next.path}`)} title={tidyTitle(next.title)}>{ui("pick_up")} ›</a>
				{:else}
					<a href={resolve("/ex/intro/001-make-a-sound")}>{ui("start_learning")} ›</a>
				{/if}
				<a href={resolve("/ex")}>{ui("all_steps")}</a>
			</nav>
			{#if kept}
				<a name="open" href={resolve("/tools/sketchpad")}>{ui("keep_added_short")}</a>
			{:else}
				<button type="button" onclick={keep} disabled={!played} data-ui="box">+ {ui("keep_sketch_short")}</button>
			{/if}
		</div>
		<output aria-live="polite" {lang}>{said}</output>
		<note-fall live direction="up" bind:this={fall}></note-fall>
	</div>
</Shell>

<style>
	/* one quiet line, then the notes down to the keys; what + Sketch says floats over the
	   notes' top edge, so nothing moves as you play */
	.scratch {
		position: relative;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}
	.line {
		display: flex;
		gap: 0.5rem 1rem;
		align-items: center;
		justify-content: space-between;
		height: 2.75rem;
		flex: none;
		min-width: 0;
	}
	nav {
		display: flex;
		gap: 1rem;
		min-width: 0;
	}
	nav a {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	nav a:first-child {
		font-weight: 600;
	}
	nav, nav a:last-child { flex: none; }
	.line button { background: var(--color-surface); color: inherit; border: 1px solid var(--color-border); border-radius: var(--radius); }
	.line button:disabled { visibility: hidden; }
	.line > a { display: inline-flex; align-items: center; }
	.line :is(button, a[name="open"]) {
		flex: none;
		min-height: 2.75rem;
		padding: 0 1rem;
	}
	@media (max-width: 35rem) {
		.line { gap: 0; }
		nav { width: 100%; gap: 0.6rem; justify-content: space-between; }
		nav a { font-size: 0.9rem; }
		.line :is(button, a[name="open"]) { position: absolute; top: 3rem; right: 0; z-index: 1; }
		.line a[name="open"] { padding: 0; font-size: 0.9rem; }
		.scratch output { max-width: 46%; white-space: normal; }
	}
	output {
		position: absolute;
		z-index: 1;
		top: 2.9rem;
		left: 0;
		right: 0;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-size: 0.85rem;
		color: var(--color-text-info);
	}
	note-fall {
		flex: 1 1 0;
		/* the bars line up with the keys, edge to edge, and rise from them: so this reaches both */
		margin-inline: calc(-1 * var(--band-pad-x, 1rem));
		margin-bottom: -0.75rem;
	}
</style>
