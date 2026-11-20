<script lang="ts">
	import './layout.css';
	import { onNavigate } from '$app/navigation';
	import { asset, resolve } from '$app/paths';
	import { page } from '$app/state';
	import Nav from '#lib/components/Nav.svelte';
	import IsoMenu from '#lib/components/IsoMenu.svelte';
	import { site } from '#lib/content/site.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// The home page has the 3D scene behind it; every other page gets the flat
	// isometric floor.
	const isHome = $derived(page.url.pathname === resolve('/'));

	// Cross-fade between pages where the browser supports View Transitions.
	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

<svelte:head>
	<meta name="description" content="{site.name}: {site.tagline}" />
	<meta name="theme-color" content="#c1efed" />
	<link rel="icon" type="image/png" href={asset('favicon.png')} />
</svelte:head>

<a
	href="#main"
	class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-paper focus:px-3 focus:py-2 focus:text-ink"
>
	Skip to content
</a>

<!-- Below the lg breakpoint the top bar is used; from lg up, the rail and lever menu. -->
<Nav />
<IsoMenu />
<div class="min-h-svh lg:pl-20" class:iso-floor={!isHome}>
	<main id="main" class:pb-24={!isHome}>
		{@render children()}
	</main>
</div>
