<script>
	import { resolve } from "$app/paths";
	import { pagesIn } from "#lib/content.js";

	/** folders to list, e.g. ["ex/practice"] */
	let { sections = ["ex/intro", "ex/practice", "ex/theory"] } = $props();
</script>

{#each sections as section}
	<h3>{section.split("/").at(-1)}</h3>
	<ul>
		{#each pagesIn(section) as page}
			<li><a href={resolve(`/${page.path}`)}>{page.title}</a></li>
		{/each}
	</ul>
{/each}
