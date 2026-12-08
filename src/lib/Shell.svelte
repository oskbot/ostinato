<script>
	/*
	  A page shell: every page is one of four layouts (src/lib/css/shells.css).
	  - entry: one thing to learn (a lesson step, a note, an interval, a chord, a kind, a scale):
	    label, name, one line, then the thing to see and hear; its quest card and Next row at the side
	  - index: lists of things to open (lessons, library lists, search, favourites, progress)
	  - prose: text to read (docs, about), with "on this page" beside it where it fits
	  - workspace: a tool that takes the whole band between the bar and the dock

	  <Shell shell="entry" label="Chord" title="Am" line="A minor · darker">
	    {#snippet rail()}…{/snippet}   a nav at the far left where it fits (entry), "on this page" (prose)
	    …the page: stage first; a <quest-list> goes to the side on a wide screen
	    {#snippet next()}…{/snippet}   the Next row: next step, or the neighbours of this entry
	  </Shell>

	  label and title can be snippets too; titleLang and lineLang mark text that stays in English. Places are attributes: data-shell, data-slot.
	*/
	let { shell = "entry", label = "", title = "", line = "", titleLang, lineLang, railLabel = "", rail, next, nextLabel = "", children } = $props();
	let el = $state();

	// the side card and the Next row hold together: each needs to know how tall the other is
	$effect(() => {
		if (!el) return;
		const measure = () => {
			const q = el.querySelector(":scope > quest-list:only-of-type, :scope > [data-slot=task] > quest-list");
			const n = el.querySelector(":scope > [data-slot=next]");
			if (q) el.style.setProperty("--quest-h", q.offsetHeight + "px");
			else el.style.removeProperty("--quest-h");
			if (n) el.style.setProperty("--next-h", n.offsetHeight + "px");
		};
		const ro = new ResizeObserver(measure);
		const watch = () => {
			ro.disconnect();
			ro.observe(el);
			el.querySelectorAll(":scope > quest-list, :scope > [data-slot=next]").forEach((x) => ro.observe(x));
			measure();
		};
		const mo = new MutationObserver(watch);
		mo.observe(el, { childList: true });
		watch();
		return () => (ro.disconnect(), mo.disconnect());
	});
</script>

<article data-shell={shell} bind:this={el}>
	<header data-slot="head">
		<!-- what kind of page this is; an index page is named by its title and the bar already -->
		{#if shell !== "index"}<p data-slot="label" data-ui>{#if typeof label === "function"}{@render label()}{:else}{label}{/if}</p>{/if}
		<h1 lang={titleLang}>{#if typeof title === "function"}{@render title()}{:else}{title}{/if}</h1>
		<!-- always there, so what follows starts at one height -->
		<p data-slot="line" lang={lineLang}>{line}</p>
	</header>
	{#if shell === "entry"}
		<!-- an entry's parts are the shell's own grid items, so a quest card among them can go to the side -->
		{@render children?.()}
	{:else}
		<div data-slot="body">{@render children?.()}</div>
	{/if}
	{#if next}<nav data-slot="next" aria-label={nextLabel || undefined}>{@render next()}</nav>{/if}
	{#if rail}<nav data-slot="rail" aria-label={railLabel}>{@render rail()}</nav>{/if}
</article>
