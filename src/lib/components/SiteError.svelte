<script lang="ts">
	// The fest site's error page (404s included), in the site's frame. +error.svelte
	// fetches it only when an error is shown.
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import SiteFrame from '#lib/components/SiteFrame.svelte';
	import World from '#lib/components/World.svelte';
	import { site } from '#lib/content/site.ts';

	const notFound = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{notFound ? 'Not found' : 'Error'} · {site.name}</title>
</svelte:head>

<SiteFrame>
	<header class="opening">
		<h1 class="sr page-name">{notFound ? 'Page not found' : 'Something went wrong'}</h1>
		<div class="lead" data-keep>
			<span class="label">{page.status} · {notFound ? 'Not found' : 'Error'}</span>
			<p class="lede">
				{notFound ? 'There is no page at this address.' : 'This page could not be loaded.'}
			</p>
			<p class="copy"><a class="label ul" href={resolve('')}>Back to the home page →</a></p>
		</div>
	</header>

	{#key page.status}
		<World title={String(page.status)} stations={[]} />
	{/key}
</SiteFrame>
