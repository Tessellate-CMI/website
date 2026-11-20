<script lang="ts">
	import Hero from '#lib/components/Hero.svelte';
	import { site } from '#lib/content/site.ts';
</script>

<svelte:head>
	<title>{site.name}</title>
</svelte:head>

<Hero />

<!-- Empty stretch: the grid keeps building behind it as the page scrolls, with
     the countdown clock and the rest of the factory (all part of the scene). -->
<div class="h-[175vh]" aria-hidden="true"></div>
