<script>
	import "#lib/css/index.css";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { afterNavigate, onNavigate, goto } from "$app/navigation";
	import { onMount } from "svelte";
	import { icon } from "#lib/ui/icons.js";
	import { pages, STAGES, tidyTitle } from "#lib/content.js";
	// define the web components once Svelte has hydrated the page, so they never
	// change the server-rendered markup under it
	onMount(() => import("#lib/register.js"));

	// what you play by yourself lands in your collection; a new find says hello
	let found = $state(null);
	onMount(() => {
		let stop, timer;
		import("#lib/store/collection.js").then(({ listen }) => (stop = listen()));
		const LABEL = { chord: "chord", interval: "interval", scale: "scale" };
		const onNew = async (e) => {
			const { kind, id } = e.detail;
			const { chordBySlug } = await import("#lib/music/library.js");
			const { intervalById } = await import("#lib/music/intervals.js");
			const name = kind === "chord" ? chordBySlug(id)?.label : kind === "interval" ? intervalById(id)?.name : id;
			found = { kind: LABEL[kind] || kind, name, href: resolve(`/library/${kind}s/${id}`) };
			clearTimeout(timer);
			timer = setTimeout(() => (found = null), 4000);
		};
		document.addEventListener("collection:new", onNew);
		return () => (stop?.(), clearTimeout(timer), document.removeEventListener("collection:new", onNew));
	});
	// the page scrolls inside main, so a new page starts at its top
	afterNavigate(({ type }) => {
		if (type !== "popstate") document.getElementById("content")?.scrollTo(0, 0);
		folded = false;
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
	// where you read. Folding them yourself on a playing page sticks.
	const PLAYS = "quest-list, jam-band, ear-quiz, scale-view, chord-view, gm-sounds, step-grid, piano-layout, [data-plays]";
	let folded = false;
	function dock() {
		const app = document.querySelector("piano-app");
		if (!app) return;
		// closed until you've said what you play on (the first lesson asks, gently)
		const chosen = (() => { try { return !!localStorage.getItem("ostinato:instrument"); } catch (e) { return true; } })();
		const asking = !!document.querySelector("#content instrument-pick:not([picked])");
		const plays = chosen && !!document.getElementById("content")?.querySelector(PLAYS);
		app.toggleAttribute("folded", asking || !plays || folded);
	}
	onMount(() => {
		const app = document.querySelector("piano-app");
		const onClick = (e) => {
			if (e.target.closest?.('[name="fold"]'))
				requestAnimationFrame(async () => {
					folded = app.hasAttribute("folded");
					// opening the keys yourself is an answer too: the screen
					if (!folded) {
						const s = await import("#lib/store/instrument.js");
						if (!s.instrument()) s.setInstrument("screen");
					}
				});
		};
		app?.addEventListener("click", onClick);
		// decide again whenever the page's content changes
		let queued = false;
		const watch = new MutationObserver(() => {
			if (queued) return;
			queued = true;
			requestAnimationFrame(() => ((queued = false), dock()));
		});
		watch.observe(document.getElementById("content"), { childList: true, subtree: true });
		customElements.whenDefined("piano-app").then(dock);
		document.addEventListener("instrument:change", dock);
		return () => (app?.removeEventListener("click", onClick), watch.disconnect());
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
	let { children } = $props();
	// guided shows the lessons; open shows everything (data-full hides the rest)
	const menu = [
		["Lessons", "/ex"],
		["Library", "/library", "full"],
		["Your progress", "/progress"],
		["Docs", "/docs"],
		["About", "/info"],
	];
	let open = $state(false);
	onMount(() => import("#lib/store/open.js").then(({ subscribe }) => subscribe((o) => (open = o))));
	const setOpen = async (o) => (await import("#lib/store/open.js")).setOpen(o);
	// the whole path done: everything opens, like the end of a game
	onMount(async () => {
		const [{ subscribe }, { pathSteps }, o] = await Promise.all([import("#lib/store/progress.js"), import("#lib/content.js"), import("#lib/store/open.js")]);
		return subscribe((s) => {
			if (!o.isOpen() && pathSteps().every((p) => s.steps[p.path]?.done)) o.setOpen(true);
		});
	});
	const here = $derived(page.url.pathname);
	// light, dark, or follow the device; the menu closes when you go somewhere
	let look = $state("auto");
	onMount(() => import("#lib/store/theme.js").then(({ theme }) => (look = theme())));
	const pick = async (t) => ((look = t), (await import("#lib/store/theme.js")).setTheme(t));
	afterNavigate(() => document.getElementById("site-menu")?.close?.());

	// where you are: the places above this page, each a way back up
	const NAMES = { search: "Search", ex: "Lessons", library: "Library", chords: "Chords", scales: "Scales", intervals: "Intervals", docs: "Docs", components: "Components", info: "About" };
	const PLACES = ["library", "library/chords", "library/scales", "library/intervals"];
	const crumbs = $derived.by(() => {
		const root = resolve("/").replace(/\/$/, "");
		const parts = here.slice(root.length).split("/").filter(Boolean);
		return parts.slice(0, -1).map((part, i) => {
			const p = parts.slice(0, i + 1).join("/");
			const stage = STAGES.find((s) => s.folder === p);
			const pg = pages.find((x) => x.path === p);
			return { label: stage?.title || NAMES[part] || (pg ? tidyTitle(pg.title) : part), href: pg || PLACES.includes(p) ? resolve("/" + p) : null };
		});
	});
	const openMenu = () => document.getElementById("site-menu").showModal();
	const closeMenu = () => document.getElementById("site-menu").close();
</script>

<header>
	<a href={resolve("/")} aria-label="ostinato, home" aria-current={here === resolve("/") ? "page" : undefined}>{@html icon("piano")}<span>ostinato</span></a>
	{#if crumbs.length}
		<nav aria-label="You are in">
			<ol>
				{#each crumbs as c}<li>{#if c.href}<a href={c.href}>{c.label}</a>{:else}<span>{c.label}</span>{/if}</li>{/each}
			</ol>
		</nav>
	{/if}
	<button name="menu" type="button" onclick={openMenu} aria-haspopup="dialog" aria-label="Menu" title="Menu" accesskey="m">{@html icon("menu")}</button>
</header>

<main id="content" class="content">
	<div class="page">{@render children()}</div>
</main>

<!-- the big piano stays mounted while you move between pages -->
<piano-app folded
	><fieldset name="keys">
		<legend>Computer keys</legend>
		<p>Q to ] play from C, with the number row for the black keys. Z to / go on an octave up.</p>
		<key-shortcuts list></key-shortcuts>
	</fieldset>
	<p><a href={resolve("/docs/midi")}>Help with MIDI keyboards</a> · <a href={resolve("/docs/keys")}>computer keys</a></p></piano-app
>
<dialog id="site-menu" closedby="any" aria-labelledby="site-menu-title" onclick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
<header><h2 id="site-menu-title">Menu</h2><button name="close" type="button" onclick={closeMenu} aria-label="Close" title="Close">{@html icon("close")}</button></header>
<form role="search" action={resolve("/search")} method="get"
	><input type="search" name="query" placeholder="Search" aria-label="Search" autocomplete="off" enterkeyhint="search" /></form
>
<nav aria-label="ostinato">
	{#each menu as [label, href, full]}
		<a href={resolve(href)} data-full={full ? "" : undefined} aria-current={here.startsWith(resolve(href)) ? "page" : undefined}>{label}</a>
	{/each}
	<button type="button" name="ask" onclick={() => (closeMenu(), document.getElementById("ai-sheet").showPopover())}>Ask the AI</button>
</nav>
<footer>
	<fieldset>
		<legend>Look</legend>
		{#each [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]] as [t, label]}
			<button type="button" aria-pressed={look === t} onclick={() => pick(t)}>{label}</button>
		{/each}
	</fieldset>
	<fieldset>
		<legend>Show</legend>
		<button type="button" aria-pressed={!open} onclick={() => setOpen(false)}>Lessons</button>
		<button type="button" aria-pressed={open} onclick={() => setOpen(true)}>Everything</button>
	</fieldset>
</footer>
</dialog>
<!-- the AI you bring, a sheet over the page that keeps talking as you move around -->
<section id="ai-sheet" popover="manual" aria-label="Ask the AI"
	><button name="close" type="button" popovertarget="ai-sheet" popovertargetaction="hide" aria-label="Close" title="Close">{@html icon("down")}</button
	><ai-chat></ai-chat></section
>
<!-- previews for links in text, like Wikipedia's -->
<link-preview></link-preview>
{#if found}
	<a class="found" href={found.href} onclick={() => (found = null)} aria-live="polite"
		><small>New {found.kind} found</small>{found.name}</a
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
		padding: 0.5rem 1.2rem;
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
	#site-menu > form { flex: none; padding-bottom: 0.2rem; }
	#site-menu > form input {
		width: 100%;
		min-height: 3rem;
		padding: 0 1rem;
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		background: var(--color-surface);
		color: inherit;
		font: inherit;
		font-size: 1.1rem;
	}
	#site-menu > nav {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}
	#site-menu button[name="ask"] {
		min-height: 3rem;
		padding: 0 1rem;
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
		padding: calc(0.6rem + env(safe-area-inset-top)) 0.8rem 0.8rem;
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
		padding: 0 1rem;
		border-radius: var(--radius);
		color: inherit;
		text-decoration: none;
		font-size: 1.15rem;
	}
	#site-menu a[aria-current] {
		background: var(--color-bg-2);
	}
	#site-menu fieldset {
		display: flex;
		gap: 0.3rem;
		margin: 0;
		padding: 0.2rem 0;
		border: 0;
	}
	#site-menu legend {
		float: left;
		align-self: center;
		margin-right: auto;
		padding: 0;
		color: var(--color-text-info);
	}
	#site-menu fieldset button {
		min-width: 4.2rem;
		min-height: 2.75rem;
		border: 0;
		border-radius: 99rem;
		background: var(--color-bg-2);
		color: inherit;
		font: inherit;
		font-weight: 600;
	}
	#site-menu fieldset button[aria-pressed="true"] {
		background: var(--color-text);
		color: var(--color-bg);
	}
</style>
