<script>
	import "#lib/css/index.css";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { afterNavigate, onNavigate } from "$app/navigation";
	import { onMount } from "svelte";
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
		const home = page.url.pathname === resolve("/");
		const plays = home || !!document.getElementById("content")?.querySelector(PLAYS);
		app.toggleAttribute("folded", !plays || folded);
	}
	onMount(() => {
		const app = document.querySelector("piano-app");
		const onClick = (e) => {
			if (e.target.closest?.('[name="fold"]')) requestAnimationFrame(() => (folded = app.hasAttribute("folded")));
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
		return () => (app?.removeEventListener("click", onClick), watch.disconnect());
	});

	let { children } = $props();
	const menu = [
		["Learn", "/ex"],
		["Library", "/library"],
		["About", "/info"],
	];
	const here = $derived(page.url.pathname);
</script>

<header>
	<a href={resolve("/")} aria-label="ostinato, home"><strong>ostinato</strong></a>
	<nav>
		{#each menu as [label, href]}
			<a href={resolve(href)} aria-current={here.startsWith(resolve(href)) ? "page" : undefined}>{label}</a>
		{/each}
	</nav>
</header>

<main id="content" class="content">
	{@render children()}
</main>

<!-- the big piano stays mounted while you move between pages -->
<piano-app></piano-app>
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
		top: 3.6rem;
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
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem;
		flex: none;
		padding: 0.4rem clamp(0.8rem, 5vw, 4rem);
	}
	header a {
		color: inherit;
		text-decoration: none;
	}
	header strong {
		font-size: 1.15rem;
		letter-spacing: 0.02em;
	}
	nav {
		display: flex;
		gap: 0.1rem;
		min-width: 0;
	}
	/* thumb-sized tabs that still fit a 320px phone */
	nav a {
		display: flex;
		align-items: center;
		min-height: 2.75rem;
		padding: 0 clamp(0.5rem, 3vw, 0.9rem);
		border-radius: 999px;
		white-space: nowrap;
	}
	nav a[aria-current] {
		background: var(--color-bg-2);
	}
</style>
