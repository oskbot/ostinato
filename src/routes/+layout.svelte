<script>
	import "#lib/css/index.css";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { afterNavigate } from "$app/navigation";
	import { onMount } from "svelte";
	// define the web components once Svelte has hydrated the page, so they never
	// change the server-rendered markup under it
	onMount(() => import("#lib/register.js"));
	// the page scrolls inside main, so a new page starts at its top
	afterNavigate(({ type }) => type !== "popstate" && document.getElementById("content")?.scrollTo(0, 0));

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

<style>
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
