<script>
	let { data } = $props();
	const Page = $derived(data.component);
</script>

<svelte:head>
	<title>{data.metadata.title ? `${data.metadata.title} · ostinato` : "ostinato"}</title>
</svelte:head>

{#if data.metadata.title}
	<h1 class="title">{data.metadata.title}</h1>
{/if}
<Page />
