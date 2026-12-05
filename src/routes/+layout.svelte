<script>
	import "#lib/css/index.css";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";

	let { children } = $props();
	const menu = [
		["Learn", "/ex"],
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

<style>
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		max-width: 40rem;
		width: 100%;
		margin: 0 auto;
		padding: 0.6rem 1.1rem;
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
		gap: 0.3rem;
	}
	nav a {
		padding: 0.45rem 0.8rem;
		border-radius: 999px;
	}
	nav a[aria-current] {
		background: var(--color-bg-2);
	}
</style>
