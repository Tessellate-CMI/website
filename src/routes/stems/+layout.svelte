<script>
	// STEMS (Scholastic Test of Excellence in Mathematical Sciences), brought
	// over as it was from Tessellate-CMI/tessellate-frontend. It keeps its own
	// look and has no menu; the one addition is the way back to the fest site.
	// That link reloads the page, so STEMS's stylesheet doesn't stay behind.
	import './stems.css';
	import { asset, resolve } from '$app/paths';
	import Footer from '#lib/stems/components/Footer.svelte';
</script>

<svelte:head>
	<title>STEMS · Tessellate</title>
	<link rel="icon" type="image/png" href={asset('favicon.png')} />
</svelte:head>

<a
	href={resolve('')}
	data-sveltekit-reload
	class="right-2 top-2 border-black bg-white px-3 py-1 font-heading text-lg hover:bg-black hover:text-white md:right-4 md:top-4 md:text-xl fixed z-20 border-2 transition-all duration-300"
	>← Tessellate</a
>

<div class="font-body">
	<slot />

	<Footer></Footer>
</div>
