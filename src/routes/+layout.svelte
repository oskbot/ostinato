<script>
	import "#lib/css/index.css";
	import { resolve } from "$app/paths";

	let { children } = $props();
	const menu = [
		["home", "/"],
		["exercises", "/ex"],
		["components", "/components"],
		["tools", "/tools"],
		["info", "/info"],
	];
</script>

<nav class="menu">
	{#each menu as [label, href]}
		<a href={resolve(href)}>{label}</a>
	{/each}
</nav>

<main id="content" class="content">
	{@render children()}
</main>

<!-- the big piano stays mounted while you move between pages -->
<piano-app></piano-app>

<style>
	.menu {
		display: flex;
		flex-wrap: wrap;
		gap: 1em;
		padding: 0.5em 1em;
	}
</style>
