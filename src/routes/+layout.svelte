<script>
	import "#lib/css/index.css";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { afterNavigate, onNavigate, goto } from "$app/navigation";
	import { onMount } from "svelte";
	import { icon } from "#lib/ui/icons.js";
	import { pages, STAGES, tidyTitle, searchDocs, continueStep, pathSteps } from "#lib/content.js";
	import { subscribe as progressOf } from "#lib/store/progress.js";
	import { search } from "#lib/search.js";
	import { t, LANGS } from "#lib/i18n/index.js";
	import { apply, setLang, chosen, deviceLang } from "#lib/store/lang.js";
	import { systemFor } from "#lib/store/names.js";
	import { VIEWS, notation, setNotation } from "#lib/store/notation.js";
	import { start as startCapture, subscribe as takeOf, isOwn } from "#lib/store/recordings.js";
	import { startSession, arrive } from "#lib/audio/session.js";
	import { transport } from "#lib/audio/transport.js";
	import { input, setInput } from "#lib/store/input.js";
	import SearchResult from "#lib/SearchResult.svelte";
	import { heard, anyLoop } from "#lib/audio/player-state.js";
	// define the web components once Svelte has hydrated the page, so they never
	// change the server-rendered markup under it
	onMount(() => import("#lib/register.js"));
	// everything you play on the dock, this session (home shows it rising over the keys)
	onMount(startCapture);
	// what plays belongs to the app: a loop goes on from page to page until a page with its own music takes the clock
	onMount(() => startSession(transport));
	afterNavigate(() => arrive(document.getElementById("content")));
	// the top bar's two slots, the same on every page: the loop (home's ↻ moves in, see note-scratch; else a stop while
	// anything loops) and Project (this take in the Sketchpad, once it has a note of yours)
	let take = $state(null);
	onMount(() => takeOf((rec) => (take = rec?.tracks[0].notes.some(isOwn) ? rec.id : null)));
	let looping = $state(false);
	onMount(() => {
		let heard_ = new Map();
		const on = (e) => ((heard_ = heard(heard_, e.detail)), (looping = anyLoop(heard_)));
		document.addEventListener("player:state", on);
		return () => document.removeEventListener("player:state", on);
	});
	const stopLoops = () => document.dispatchEvent(new CustomEvent("notes:stop"));

	// on home the top bar holds the way into lessons: the first step before you've started one, then where you left off, then all of them
	const first = pathSteps()[0];
	let next = $state(null);
	let started = $state(false);
	onMount(() =>
		progressOf((s) => {
			started = !!(s?.last || Object.keys(s?.steps || {}).length);
			next = continueStep(s);
			// app.html guessed this before the first paint (html[data-started] hides the prerendered Start here); keep it true
			document.documentElement.toggleAttribute("data-started", started);
		}),
	);

	// what you play by yourself lands in your collection; a new find says hello
	let found = $state(null);
	onMount(() => {
		let stop, timer;
		import("#lib/store/found.js").then(({ listen }) => (stop = listen()));
		const onNew = async (e) => {
			const { kind, id } = e.detail;
			const { chordBySlug } = await import("#lib/music/library.js");
			const { intervalById } = await import("#lib/music/intervals.js");
			const name = kind === "chord" ? chordBySlug(id)?.label : kind === "interval" ? intervalById(id)?.name : id;
			found = { kind, name, href: resolve(`/library/${kind}s/${id}`) };
			clearTimeout(timer);
			timer = setTimeout(() => (found = null), 4000);
		};
		document.addEventListener("found:new", onNew);
		return () => (stop?.(), clearTimeout(timer), document.removeEventListener("found:new", onNew));
	});
	// the notation view (names / chord / staff / midi), kept in sync across the app
	let view = $state("names");
	onMount(() => {
		view = notation();
		const onNotation = () => (view = notation());
		document.addEventListener("notation:change", onNotation);
		return () => document.removeEventListener("notation:change", onNotation);
	});
	// the page scrolls inside main, so a new page starts at its top
	afterNavigate(({ type }) => {
		if (type !== "popstate") document.getElementById("content")?.scrollTo(0, 0);
		folded = null;
	});

	// pages glide into each other where the browser can
	onNavigate((nav) => {
		if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		return new Promise((done) => {
			document.startViewTransition(async () => {
				done();
				await nav.complete;
			});
		});
	});

	// the keys take a third of a phone: open them where you play, fold them
	// where you read. Folding or opening them yourself sticks until you change page:
	// the page changing under you (a note drawn, a quest ticked) never undoes it.
	const PLAYS = "quest-list, jam-band, beat-tap, ear-quiz, scale-view, scale-chords, chord-view, tone-shift, gm-sounds, step-grid, piano-layout, sketch-pad, [data-plays]";
	let folded = null; // what you chose with the dock's own button on this page, or null
	function dock() {
		const app = document.querySelector("piano-app");
		if (!app) return;
		// closed until you've said what you play on; the first lesson, which asks, has them open:
		// its first step is a key, and a touch on one is an answer too (the screen)
		const chosen = !!input();
		const asking = !!document.querySelector("#content input-pick:not([picked])");
		const content = document.getElementById("content");
		// home is played before anything is asked: its keys are open from the first frame
		const always = !!content?.querySelector('[data-plays="always"]');
		const plays = always || ((chosen || asking) && !!content?.querySelector(PLAYS));
		// an open device row (⚙ unfolds the keys for it) keeps them open: a quest ticking is no reason to fold them under it
		app.toggleAttribute("folded", !app.hasAttribute("settings") && (folded ?? !plays));
	}
	onMount(() => {
		const app = document.querySelector("piano-app");
		app?.setAttribute("chord-library", resolve("/library/chords"));
		const onClick = (e) => {
			// The button replaces its SVG when it toggles; the tapped icon is now detached.
			if (e.composedPath().some((el) => el.matches?.('button[name="fold"]')))
				requestAnimationFrame(async () => {
					folded = app.hasAttribute("folded");
					// opening the keys yourself is an answer too: the screen
					if (!folded) {
						if (!input()) setInput("screen");
					}
				});
		};
		app?.addEventListener("click", onClick);
		// a touch on a key on home is an answer too: the screen
		const onTouch = (e) => {
			const d = e.detail;
			if (!d || d.demo || !document.querySelector('#content [data-plays="always"], #content input-pick:not([picked])')) return;
			if (d.source === "pointer" && !input()) setInput("screen");
			// MIDI and computer keys may start outside a phone's visible octave.
			if (["midi", "keyboard"].includes(d.source) && !app.hasAttribute("folded") && !app.querySelector("piano-layout")?._pointers?.size)
				document.dispatchEvent(new CustomEvent("notes:show", { detail: { midi: [d.midi] } }));
		};
		app?.addEventListener("noteon", onTouch);
		// pressing Play on a band is an answer too: you'll play along on the screen's keys
		const onBand = (e) => {
			if (input() || !e.composedPath().some((el) => el.localName === "jam-band")) return;
			setInput("screen");
			dock();
		};
		document.addEventListener("notes:show", onBand, true);
		// decide again whenever the page's content changes
		let queued = false;
		const watch = new MutationObserver(() => {
			if (queued) return;
			queued = true;
			requestAnimationFrame(() => ((queued = false), dock()));
		});
		watch.observe(document.getElementById("content"), { childList: true, subtree: true });
		customElements.whenDefined("piano-app").then(dock);
		document.addEventListener("input:change", dock);
		return () => (app?.removeEventListener("click", onClick), app?.removeEventListener("noteon", onTouch), document.removeEventListener("notes:show", onBand, true), watch.disconnect());
	});

	// ☆ in the dock keeps what you hold, as played; it shows filled when that's kept already
	onMount(() => {
		const app = document.querySelector("piano-app");
		if (!app) return;
		let store, stop;
		const mark = () => {
			const held = (app.getAttribute("held") || "").split(" ").filter(Boolean);
			app.toggleAttribute("kept", !!store && held.length > 0 && store.has(store.idOf(held)));
		};
		const onKeep = (e) => {
			const id = store?.idOf(e.detail.midi);
			if (id) e.detail.keep ? store.add(id) : store.remove(id);
		};
		const watch = new MutationObserver(mark);
		watch.observe(app, { attributeFilter: ["held"] });
		app.addEventListener("notes:keep", onKeep);
		import("#lib/store/favourites.js").then((s) => ((store = s), (stop = s.subscribe(mark)), app.setAttribute("keep", "")));
		return () => (stop?.(), watch.disconnect(), app.removeEventListener("notes:keep", onKeep));
	});

	// the AI's open_page tool asks to go somewhere
	onMount(() => {
		const go = (e) => {
			const p = String(e.detail?.path || "/");
			if (p.startsWith("/") && !p.startsWith("//")) goto(resolve(p));
		};
		document.addEventListener("site:open", go);
		return () => document.removeEventListener("site:open", go);
	});
	// the language: app.html put it on <html lang> before anything drew. The page is prerendered
	// in English; in the browser this starts as <html lang>, so hydration draws it in yours at once.
	// A change from the menu (lang:change) draws #content again ({#key lang} below).
	let lang = $state(typeof document === "undefined" ? "en" : document.documentElement.lang || "en");
	let pick = $state("auto");
	onMount(() => {
		const on = (e) => ((lang = e.detail.lang), (system = systemFor(lang)));
		document.addEventListener("lang:change", on);
		pick = chosen();
		lang = apply();
		system = systemFor(lang);
		// hydrated in your language: the interface words can show now (app.html hid them)
		requestAnimationFrame(() => delete document.documentElement.dataset.wait);
		return () => document.removeEventListener("lang:change", on);
	});
	// lesson and page text is English for now: say so, so it's read out as English
	// (marked in English too: while a German page is still being put into German, app.html shows only lang="en" text)
	const bodyLang = $derived(page.route.id === "/[...path]" ? "en" : undefined);
	let { children } = $props();
	const here = $derived(page.url.pathname);
	const menu = $derived.by(() => {
		return [
			["nav_lessons", "/ex"],
			["nav_library", "/library"],
			["nav_recordings", "/recordings"],
			["nav_favourites", "/favourites"],
			["nav_progress", "/progress"],
			["nav_docs", "/docs"],
			["nav_about", "/info"],
		].map(([key, href]) => [t(lang, key), href]);
	});
	// the menu closes when you go somewhere
	afterNavigate(() => document.getElementById("site-menu")?.close?.());

	// where you are: the places above this page, each a way back up
	const NAMES = { search: "search", ex: "nav_lessons", library: "nav_library", chords: "nav_chords", scales: "nav_scales", intervals: "nav_intervals", notes: "nav_notes", rhythm: "nav_rhythm", docs: "nav_docs", components: "nav_components", info: "nav_about", favourites: "nav_favourites", recordings: "nav_recordings", progress: "nav_progress" };
	const PLACES = ["library", "library/chords", "library/scales", "library/intervals", "library/notes", "library/rhythm"];
	const crumbs = $derived.by(() => {
		const root = resolve("/").replace(/\/$/, "");
		const parts = here.slice(root.length).split("/").filter(Boolean);
		// a workspace page (a tool, full screen) has no big title: its name is the last crumb
		const tool = page.data?.metadata?.shell === "workspace" && page.data.metadata.title;
		const trail = parts.slice(0, -1).map((part, i) => {
			const p = parts.slice(0, i + 1).join("/");
			const stage = STAGES.find((s) => s.folder === p);
			const pg = pages.find((x) => x.path === p);
			const own = NAMES[part] && !stage;
			// stage and page titles are lesson text, English for now
			return { label: stage?.title || (own ? t(lang, NAMES[part]) : pg ? tidyTitle(pg.title) : part), en: !own && lang !== "en" ? "en" : undefined, href: pg || PLACES.includes(p) ? resolve("/" + p) : null };
		});
		return tool ? [...trail, { label: tidyTitle(tool), en: lang !== "en" ? "en" : undefined, href: null }] : trail;
	});
	const closeMenu = () => document.getElementById("site-menu").close();
	// the one way into the menu now: it opens with the search field ready, since that's
	// the thing most worth a tap, and the nav below it is still right there to click.
	// A finger opens it without the field focused, so the phone's keyboard doesn't cover the menu;
	// Ctrl+K, the accesskey and a mouse click (no pointerType "touch") get the field ready
	const openSearch = (e) => {
		const menu = document.getElementById("site-menu");
		if (!menu.open) menu.showModal();
		if (e?.pointerType !== "touch" && e?.pointerType !== "pen") menu.querySelector("input").focus();
	};
	// the menu's search: the first few results as you type, all of them on /search
	let query = $state("");
	let system = $state("letters");
	const hits = $derived(search(query, { system, docs: searchDocs, limit: 200 }));
	const said = $derived(query.trim().length < 2 ? "" : hits.length ? t(lang, "search_found", { n: hits.length }) : t(lang, "search_none"));
	// results grow the menu down from where it sits, so the field stays under your finger
	const pin = (dialog) => {
		if (!query || dialog.style.marginTop) return;
		const top = dialog.getBoundingClientRect().top;
		dialog.style.marginTop = top + "px";
		dialog.style.maxHeight = `calc(100dvh - ${top}px - 1rem)`;
	};
	const unpin = (dialog) => ((query = ""), dialog.style.removeProperty("margin-top"), dialog.style.removeProperty("max-height"));
</script>

<header>
	<a href={resolve("/")} aria-label={t(lang, "home")} aria-current={here === resolve("/") ? "page" : undefined}>{@html icon("piano")}<span>ostinato</span></a>
	{#if here === resolve("/")}
		<nav aria-label={t(lang, "nav_lessons")}>
			<ol><li>{#if next}<a href={resolve(`/${next.path}`)} title={tidyTitle(next.title)}>{t(lang, "lesson_continue")} ›</a>{:else if !started && first}<a href={resolve(`/${first.path}`)} title={tidyTitle(first.title)} data-start>{t(lang, "lesson_start")} ›</a>{:else}<a href={resolve("/ex")}>{t(lang, "nav_lessons")} ›</a>{/if}</li></ol>
		</nav>
	{:else if crumbs.length}
		<nav aria-label={t(lang, "you_are_in")}>
			<ol>
				{#each crumbs as c}<li>{#if c.href}<a href={c.href} lang={c.en}>{c.label}</a>{:else}<span lang={c.en}>{c.label}</span>{/if}</li>{/each}
			</ol>
		</nav>
	{/if}
	<span name="loop" data-ui="box"><button name="stop" type="button" hidden={!looping} onclick={stopLoops} aria-label={t(lang, "loop_stop")} title={t(lang, "loop_stop")}>{@html icon("stop")}</button></span>
	<span name="project"><a href={take ? resolve("/tools/sketchpad") + "?r=" + encodeURIComponent(take) : undefined} aria-hidden={take ? undefined : "true"} aria-current={here === resolve("/tools/sketchpad") ? "page" : undefined} title={t(lang, "project_open")} data-ui="box">{@html icon("project")}<span>{t(lang, "project")}</span></a></span>
	<button name="menu" type="button" onclick={openSearch} aria-haspopup="dialog" aria-label={t(lang, "menu")} title={t(lang, "menu")} shortcut="search">{@html icon("menu")}</button>
</header>

<main id="content" class="content">
	{#key lang}<div class="page" lang={bodyLang}>{@render children()}</div>{/key}
</main>

<!-- the big piano stays mounted while you move between pages -->
<piano-app folded favourites="favourites"></piano-app>
<!-- your favourites, behind the dock's door: practise one, open it, add it to the sketch -->
<keep-list panel="favourites" base={resolve("/")}></keep-list>
<dialog id="site-menu" closedby="any" aria-labelledby="site-menu-title" onclose={(e) => unpin(e.currentTarget)} onclick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
<header><h2 id="site-menu-title">{t(lang, "menu")}</h2><button name="close" type="button" onclick={closeMenu} aria-label={t(lang, "close")} title={t(lang, "close")}>{@html icon("close")}</button></header>
<form role="search" action={resolve("/search")} method="get"
	><input type="search" name="query" bind:value={query} oninput={(e) => pin(e.currentTarget.closest("dialog"))} placeholder={t(lang, "search")} aria-label={t(lang, "search")} autocomplete="off" enterkeyhint="search" />
	<p role="status">{said}</p>
	{#if query.trim() && hits.length}
		<ul aria-label={t(lang, "search_top")}>
			{#each hits.slice(0, 5) as r (r.href + r.title)}<li><SearchResult {r} /></li>{/each}
		</ul>
	{/if}</form
>
<nav aria-label={t(lang, "menu")}>
	{#each menu as [label, href]}
		<a href={resolve(href)} aria-current={here.startsWith(resolve(href)) ? "page" : undefined}>{label}</a>
	{/each}
	<button type="button" name="ask" onclick={() => (closeMenu(), document.getElementById("ai-sheet").showPopover())}>{t(lang, "ask_ai")}</button>
</nav>
<footer>
	<label
		>{t(lang, "language")}
		<select value={pick} onchange={(e) => (pick = e.currentTarget.value) && setLang(pick)}>
			<option value="auto">{t(lang, "lang_device", { name: LANGS.find((l) => l.id === deviceLang())?.name })}</option>
			{#each LANGS as l}<option value={l.id} lang={l.id}>{l.name}</option>{/each}
		</select></label
	>
	<fieldset name="notation" role="group">
		<legend>{t(lang, "band_views")}</legend>
		{#each VIEWS as v}<button type="button" value={v.id} aria-pressed={view === v.id} onclick={() => ((view = v.id), setNotation(v.id))}>{t(lang, `view_${v.id}`)}</button>{/each}
	</fieldset>
	<details name="shortcuts">
		<summary>{t(lang, "computer_keys")}</summary>
		<p>{t(lang, "computer_keys_about")}</p>
		<key-shortcuts list></key-shortcuts>
	</details>
	<p name="help"><a href={resolve("/docs/midi")} onclick={closeMenu}>{t(lang, "help_midi")}</a> · <a href={resolve("/docs/keys")} onclick={closeMenu}>{t(lang, "computer_keys_link")}</a></p>
</footer>
</dialog>
<!-- the AI you bring, a sheet over the page that keeps talking as you move around -->
<section id="ai-sheet" popover="manual" aria-label={t(lang, "ask_ai")}
	><button name="close" type="button" popovertarget="ai-sheet" popovertargetaction="hide" aria-label={t(lang, "close")} title={t(lang, "close")}>{@html icon("down")}</button
	><ai-chat></ai-chat></section
>
<!-- previews for links in text, like Wikipedia's -->
<link-preview></link-preview>
{#if found}
	<a class="found" href={found.href} onclick={() => (found = null)} aria-live="polite"
		><small>{t(lang, "found_new", { kind: t(lang, "kind_" + found.kind) })}</small>{found.name}</a
	>
{/if}

<style>
	.found {
		position: fixed;
		z-index: 30;
		top: calc(4rem + env(safe-area-inset-top));
		left: 50%;
		translate: -50% 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		min-width: 11rem;
		padding: var(--space-2) var(--space-5);
		border-radius: 1rem;
		background: var(--color-text, #222);
		color: var(--color-bg, #fff);
		text-decoration: none;
		font-weight: 700;
		box-shadow: 0 0.4rem 1.2rem rgb(0 0 0 / 0.2);
		animation: found-in 360ms var(--ease-spring, ease-out);
	}
	.found small {
		font-weight: normal;
		font-size: 0.75rem;
		opacity: 0.75;
	}
	@keyframes found-in {
		from { opacity: 0; translate: -50% -0.8rem; scale: 0.9; }
	}
	@media (prefers-reduced-motion: reduce) {
		.found { animation: none; }
	}
	/* the menu: the shared dialog look (ui.css) */
	/* results scroll first; the menu keeps a row in sight, and scrolls too */
	#site-menu > form { flex: 0 1 auto; padding-bottom: var(--space-1); }
	#site-menu > form p { margin: 0; color: var(--color-text-info); }
	#site-menu > form p:not(:empty) { padding-top: var(--space-2); }
	#site-menu > form ul {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		margin: var(--space-2) 0 0;
		padding: 0;
		list-style: none;
	}
	/* the results a little tighter than on /search, so the menu still shows under them */
	#site-menu > form ul :global(a) { padding: var(--space-2) var(--space-3) !important; gap: 0; }
	#site-menu > form ul :global(strong) { font-size: 1.05rem; }
	#site-menu > form input {
		width: 100%;
		min-height: 3rem;
		padding: 0 var(--space-4);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		background: var(--color-surface);
		color: inherit;
		font: inherit;
		font-size: 1.1rem;
	}
	#site-menu > nav {
		flex: 0 10 auto;
		min-height: 3.5rem;
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}
	/* app settings at the foot of the menu: language, notation, shortcuts, help */
	#site-menu > footer {
		display: grid;
		gap: var(--space-3);
		font-size: 0.9rem;
	}
	#site-menu > footer label {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-3);
	}
	#site-menu > footer select {
		flex: 1 1 10rem;
		min-width: 0;
		min-height: 2.75rem;
		padding: 0 var(--space-2);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		background: var(--color-surface);
		color: inherit;
		font: inherit;
	}
	#site-menu > footer fieldset[name="notation"] {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
		margin: 0;
		padding: 0;
		border: 0;
	}
	#site-menu > footer fieldset[name="notation"] legend {
		width: 100%;
		margin-bottom: var(--space-1);
		padding: 0;
		opacity: 0.75;
	}
	#site-menu > footer fieldset[name="notation"] button {
		flex: 1 1 0;
		min-width: 0;
		min-height: 2.75rem;
		padding: 0 var(--space-2);
		border: 0;
		border-radius: var(--radius);
		background: var(--color-bg-2);
		color: inherit;
		font: inherit;
	}
	#site-menu > footer fieldset[name="notation"] button[aria-pressed="true"] {
		background: var(--color-text);
		color: var(--color-bg);
	}
	#site-menu > footer details[name="shortcuts"] summary {
		display: flex;
		align-items: center;
		min-height: 2.75rem;
		cursor: pointer;
		font-weight: 600;
	}
	#site-menu > footer details[name="shortcuts"] p {
		margin: var(--space-1) 0 var(--space-2);
		opacity: 0.85;
	}
	#site-menu > footer :global(key-shortcuts p) { margin: 0 0 var(--space-1); opacity: 0.7; }
	#site-menu > footer :global(key-shortcuts dl) {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: var(--space-1) var(--space-3);
		margin: 0;
	}
	#site-menu > footer :global(key-shortcuts dd) { margin: 0; opacity: 0.85; }
	#site-menu > footer :global(kbd) {
		display: inline-block;
		min-width: 1.6em;
		padding: 0 var(--space-2);
		border-radius: 0.3rem;
		background: var(--color-bg-2);
		font: 600 0.85rem ui-monospace, monospace;
		text-align: center;
	}
	@media (pointer: coarse) and (hover: none) {
		#site-menu > footer details[name="shortcuts"] { display: none; }
	}
	#site-menu > footer p[name="help"] {
		margin: 0;
		font-size: 0.85rem;
	}
	#site-menu > footer p[name="help"] a {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		padding: 0;
		font-size: inherit;
		text-decoration: underline;
	}
	#site-menu button[name="ask"] {
		min-height: 3rem;
		padding: 0 var(--space-4);
		border: 0;
		border-radius: var(--radius);
		background: var(--color-bg-2);
		color: inherit;
		font: inherit;
		font-size: 1.15rem;
		text-align: left;
	}
	#ai-sheet {
		inset: 0 0 auto 0;
		width: 100%;
		max-width: 36rem;
		max-height: calc(100dvh - var(--dock-height) - 4rem);
		margin: 0 auto;
		padding: calc(var(--space-2) + env(safe-area-inset-top)) var(--space-3) var(--space-3);
		border: 0;
		border-radius: 0 0 1rem 1rem;
		background: var(--color-surface);
		color: var(--color-text);
		box-shadow: 0 -0.4rem 1.5rem rgb(0 0 0 / 0.25);
		overflow: auto;
	}
	#ai-sheet button[name="close"] {
		float: right;
		min-width: 2.75rem;
		min-height: 2.75rem;
		border: 0;
		border-radius: var(--radius);
		background: var(--color-bg-2);
		color: inherit;
		rotate: 180deg;
	}
	#site-menu a {
		display: flex;
		align-items: center;
		min-height: 3rem;
		padding: 0 var(--space-4);
		border-radius: var(--radius);
		color: inherit;
		text-decoration: none;
		font-size: 1.15rem;
	}
	#site-menu a[aria-current] {
		background: var(--color-bg-2);
	}
</style>
