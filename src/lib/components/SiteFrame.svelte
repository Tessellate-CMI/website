<script lang="ts">
	// The frame around every page of the fest site: its stylesheet, the
	// Register button, the footer, the menu trigger and the first page's
	// loading screen. The (site) pages get it from their layout, the error
	// page wraps itself in it. Pages outside the world (STEMS) have neither,
	// so none of this, not even the stylesheet, reaches them.
	import '../../routes/layout.css';
	import type { Snippet } from 'svelte';
	import { beforeNavigate } from '$app/navigation';
	import { asset } from '$app/paths';
	import { page } from '$app/state';
	import Footer from '#lib/components/Footer.svelte';
	import Loader from '#lib/components/Loader.svelte';
	import Trigger from '#lib/components/Trigger.svelte';
	import { site } from '#lib/content/site.ts';
	import { followLink } from '#lib/world/session.ts';
	// The two fonts every page sets text in, fetched with the page rather than
	// once its stylesheet has come and been read (the same files layout.css
	// names). The world waits for them before it builds.
	import displayFont from '../assets/fonts/fungis-heavy.woff2?url';
	import textFont from '../assets/fonts/NeueKonstantGrotesk-Book.otf?url';

	let { children }: { children: Snippet } = $props();

	// Links to other pages go through the menu trigger: it is worked, the
	// tower rises, and the page changes under it.
	beforeNavigate((navigation) => {
		if (navigation.type !== 'link' || navigation.willUnload || !navigation.to?.route.id) return;
		const to = navigation.to.url;
		if (to.pathname === page.url.pathname) return;
		if (followLink(to.pathname + to.search + to.hash)) navigation.cancel();
	});
</script>

<svelte:head>
	<meta name="description" content="{site.name}: {site.description}" />
	<meta name="theme-color" content="#c1efed" />
	<link rel="icon" type="image/png" href={asset('favicon.png')} />
	<link rel="preload" href={displayFont} as="font" type="font/woff2" crossorigin="anonymous" />
	<link rel="preload" href={textFont} as="font" type="font/otf" crossorigin="anonymous" />
</svelte:head>

<a class="skip" href="#main">Skip to content</a>

{#if site.register}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- outside the site -->
	<a class="corner tr btn pink" href={site.register} target="_blank" rel="noopener"
		>Register <span aria-hidden="true">↗</span></a
	>
{/if}

<main id="main">
	{@render children()}
</main>
<Footer />
<Trigger />
<Loader />
